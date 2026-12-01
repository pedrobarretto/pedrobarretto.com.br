import { audioContextConstructor } from "./audio-context";
import { createPitchDetector, rootMeanSquare } from "./pitch";

/**
 * Microphone → filters → analyser → pitch, with the smoothing that stops a
 * tuner from twitching. Everything about "how fast may the reading move" lives
 * here; the UI just draws whatever comes out.
 */

/** Samples fed to the detector each pass, after decimation. */
const WINDOW_SIZE = 4096;
/** Decimate down to roughly this rate — enough resolution, a quarter of the work. */
const TARGET_RATE = 20_000;
const DETECT_INTERVAL_MS = 40;

/** The quietest window that can be a string at all, however silent the room. */
const RMS_GATE = 0.004;
/** A window has to be this many times louder than the room to be listened to (~10 dB). */
const NOISE_RATIO = 3;
/** Share of the gap the floor closes per pass when the room turns out quieter than believed. */
const FLOOR_FALL = 0.5;
/** Growth per pass towards a louder room: quick while idle (~10 dB/s)… */
const FLOOR_RISE_IDLE = 1.05;
/** …and a crawl (~1 dB/s) under a note, so a ringing string doesn't gate itself out. */
const FLOOR_RISE_NOTE = 1.004;

/** Periodicity a window needs before a note appears… */
const CLARITY_TO_SHOW = 0.9;
/** …and the lower bar a note already on screen is held to while it decays. */
const CLARITY_TO_KEEP = 0.8;

/** Readings kept for the median. Odd, and ~200 ms of history. */
const HISTORY_SIZE = 5;
/** Beyond this ratio (~a semitone) a reading is a new note, not noise. */
const JUMP_RATIO = 0.06;
/** How long a note is held on screen after it stops ringing. */
const RELEASE_MS = 1200;

export type TunerSample = {
  /** Median of the recent confident readings, or null once the string dies out. */
  readonly frequency: number | null;
  readonly clarity: number;
};

export type TunerEngineError = "denied" | "unsupported" | "failed";

export type TunerStartResult = { readonly ok: true } | { readonly ok: false; readonly reason: TunerEngineError };

export type TunerEngine = {
  readonly start: () => Promise<TunerStartResult>;
  readonly stop: () => void;
};

const median = (values: readonly number[]): number =>
  [...values].sort((a, b) => a - b)[values.length >> 1];

/** Where the noise floor starts, and its lower bound: the level at which the fixed gate takes over. */
export const QUIET_FLOOR = RMS_GATE / NOISE_RATIO;

/**
 * Follows the room's quiet level from one window's RMS to the next. It drops
 * quickly, because a quieter window is proof the room is quieter, and climbs
 * slowly, because a louder one may just be the guitar.
 */
export function trackNoiseFloor(floor: number, rms: number, showingNote: boolean): number {
  const rise = showingNote ? FLOOR_RISE_NOTE : FLOOR_RISE_IDLE;
  const next = rms < floor ? floor + (rms - floor) * FLOOR_FALL : Math.min(rms, floor * rise);
  return Math.max(next, QUIET_FLOOR);
}

/** Loudness a window needs to be analysed: clear of the room, and never under the fixed gate. */
export const loudnessGate = (noiseFloor: number): number =>
  Math.max(RMS_GATE, noiseFloor * NOISE_RATIO);

/** Clarity a reading needs: a note that is showing survives its decay, a new one has to earn it. */
export const clarityGate = (showingNote: boolean): number =>
  showingNote ? CLARITY_TO_KEEP : CLARITY_TO_SHOW;

/** Largest power of two that still leaves us above TARGET_RATE. */
const decimationFor = (sampleRate: number): number => {
  let factor = 1;
  while (factor < 8 && sampleRate / (factor * 2) >= TARGET_RATE) factor *= 2;
  return factor;
};

export function createTunerEngine(onSample: (sample: TunerSample) => void): TunerEngine {
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let frame: number | null = null;
  // Bumped by stop(), so a start() still awaiting permission tears itself down
  // instead of leaving a live mic behind.
  let generation = 0;

  const stop = () => {
    generation += 1;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    void context?.close().catch(() => {});
    context = null;
  };

  const start = async (): Promise<TunerStartResult> => {
    const AudioContextCtor = audioContextConstructor();
    if (!AudioContextCtor || !navigator.mediaDevices?.getUserMedia) {
      return { ok: false, reason: "unsupported" };
    }

    const mine = generation;
    let media: MediaStream;
    try {
      // Every one of these processors is designed to flatten voice, and every
      // one of them would wreck a pitch reading.
      media = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      return {
        ok: false,
        reason: name === "NotAllowedError" || name === "SecurityError" ? "denied" : "failed",
      };
    }

    if (mine !== generation) {
      media.getTracks().forEach((track) => track.stop());
      return { ok: false, reason: "failed" };
    }

    stream = media;
    context = new AudioContextCtor();
    await context.resume();

    const decimation = decimationFor(context.sampleRate);
    const workingRate = context.sampleRate / decimation;

    const analyser = context.createAnalyser();
    analyser.fftSize = WINDOW_SIZE * decimation;

    // Room rumble below the lowest string, and string squeak / hiss above the
    // harmonics we care about, are both just noise to the detector.
    const highpass = context.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 55;
    const lowpass = context.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 1800;

    context.createMediaStreamSource(media).connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(analyser);

    const raw = new Float32Array(analyser.fftSize);
    const decimated = new Float32Array(WINDOW_SIZE);
    const detect = createPitchDetector({ sampleRate: workingRate, windowSize: WINDOW_SIZE });

    let history: number[] = [];
    let pendingJump: number | null = null;
    let lastConfidentAt = 0;
    let lastDetectAt = 0;
    let released = true;
    let noiseFloor = QUIET_FLOOR;

    /**
     * A reading more than a semitone from the current note is either a new
     * string or a glitch, and we can't tell from one frame — so it has to show
     * up twice in a row before the display follows it.
     */
    const accept = (frequency: number) => {
      if (history.length === 0) {
        history = [frequency];
        pendingJump = null;
        return;
      }
      const reference = median(history);
      if (Math.abs(frequency / reference - 1) > JUMP_RATIO) {
        const confirmed =
          pendingJump !== null && Math.abs(frequency / pendingJump - 1) < 0.03;
        if (confirmed) {
          history = [frequency, frequency, frequency];
          pendingJump = null;
        } else {
          pendingJump = frequency;
        }
        return;
      }
      pendingJump = null;
      history.push(frequency);
      if (history.length > HISTORY_SIZE) history.shift();
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - lastDetectAt < DETECT_INTERVAL_MS) return;
      lastDetectAt = now;

      analyser.getFloatTimeDomainData(raw);
      for (let i = 0; i < WINDOW_SIZE; i += 1) decimated[i] = raw[i * decimation];

      const rms = rootMeanSquare(decimated);
      noiseFloor = trackNoiseFloor(noiseFloor, rms, !released);
      const reading = rms >= loudnessGate(noiseFloor) ? detect(decimated) : null;

      if (reading && reading.clarity >= clarityGate(!released)) {
        accept(reading.frequency);
        lastConfidentAt = now;
        released = false;
        onSample({ frequency: median(history), clarity: reading.clarity });
        return;
      }

      // Hold the last note while the string decays, then let go once.
      if (!released && now - lastConfidentAt > RELEASE_MS) {
        released = true;
        history = [];
        pendingJump = null;
        onSample({ frequency: null, clarity: 0 });
      }
    };

    frame = requestAnimationFrame(tick);
    return { ok: true };
  };

  return { start, stop };
}
