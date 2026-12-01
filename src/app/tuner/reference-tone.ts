import { audioContextConstructor } from "@/lib/audio-context";

/**
 * The reference note behind each string chip: a handful of sine partials that
 * start together and die away one after another, highest first, which is most
 * of what makes a pluck sound like a pluck. Oscillators rather than a
 * Karplus-Strong delay line because a reference has to be exactly in tune, and
 * a delay line can only be a whole number of samples long.
 */

/** How long the note rings. The tuner ignores the microphone for this long too. */
export const TONE_SECONDS = 1.6;

const ATTACK_SECONDS = 0.006;
const SILENT = 0.0001;
const VOLUME = 0.22;

/**
 * Partial k: its level, and the share of the note it lasts. The upper ones
 * matter most on a phone, whose speaker can't reproduce a low E's fundamental
 * at all: the ear rebuilds the pitch from them.
 */
const PARTIALS = [
  { level: 1, length: 1 },
  { level: 0.6, length: 0.8 },
  { level: 0.4, length: 0.6 },
  { level: 0.3, length: 0.45 },
  { level: 0.22, length: 0.35 },
  { level: 0.16, length: 0.28 },
] as const;

export type ReferenceTone = {
  /** Call from a tap: browsers only let audio start inside a user gesture. */
  readonly play: (frequency: number) => void;
  readonly close: () => void;
};

export function createReferenceTone(): ReferenceTone {
  let context: AudioContext | null = null;

  const play = (frequency: number) => {
    const AudioContextCtor = audioContextConstructor();
    if (!AudioContextCtor) return;
    const audio = (context ??= new AudioContextCtor());
    void audio.resume();

    const start = audio.currentTime;
    const master = audio.createGain();
    master.gain.value = VOLUME;
    master.connect(audio.destination);

    PARTIALS.forEach(({ level, length }, index) => {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.frequency.value = frequency * (index + 1);
      envelope.gain.setValueAtTime(SILENT, start);
      envelope.gain.exponentialRampToValueAtTime(level, start + ATTACK_SECONDS);
      envelope.gain.exponentialRampToValueAtTime(SILENT, start + TONE_SECONDS * length);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.start(start);
      oscillator.stop(start + TONE_SECONDS * length);
    });
  };

  const close = () => {
    void context?.close().catch(() => {});
    context = null;
  };

  return { play, close };
}
