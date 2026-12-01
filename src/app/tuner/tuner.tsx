"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { haptic } from "@/lib/haptics";
import {
  createTunerEngine,
  type TunerEngine,
  type TunerEngineError,
  type TunerSample,
} from "@/lib/tuner-engine";
import {
  centsFrom,
  displayName,
  midiFromFrequency,
  noteFromMidi,
  TUNINGS,
  tuningStrings,
  type Note,
} from "@/lib/tuning";
import { coachLine, noteLabel, stringName, stringNumber } from "./coach";
import { createReferenceTone, TONE_SECONDS, type ReferenceTone } from "./reference-tone";
import { HOLD_MS, IN_TUNE_CENTS, sessionReducer, startSession, type Session } from "./session";
import "./tuner.css";

/** Semitones drawn either side of the note on screen. More than the tape can ever show. */
const TAPE_REACH = 4;
/** Time constant of the tape's glide to a new reading. The only smoothing the UI adds. */
const GLIDE_MS = 70;
/** A reading this many semitones away is another string: cut to it, don't scroll there. */
const SNAP_SEMITONES = 2.5;

/** The trace keeps one point per interval: 100 × 60 ms is the last six seconds. */
const TRACE_INTERVAL_MS = 60;
const TRACE_POINTS = 100;
/** Cents at the top and bottom edge of the trace. Anything beyond is simply "far". */
const TRACE_RANGE_CENTS = 30;
/** Drawing geometry of the trace, in viewBox units. */
const TRACE = { width: 600, height: 46, middle: 23, reach: 20 } as const;
const TRACE_BAND = (IN_TUNE_CENTS / TRACE_RANGE_CENTS) * TRACE.reach;

/** How long after the reference note ends before the microphone is trusted again. */
const DEAF_TAIL_MS = 300;

type Status = "idle" | "starting" | "listening" | TunerEngineError;

const ERROR_COPY: Record<TunerEngineError, string> = {
  denied:
    "The mic is blocked. Allow microphone access for this site in your browser settings and try again.",
  unsupported: "This browser can't record audio. Safari, Chrome or Firefox will do it.",
  failed: "Couldn't open the microphone. Close anything else using it and try again.",
};

/** Phones dim in about 30 seconds. Tuning six strings reliably takes longer. */
function useScreenWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;

    let sentinel: WakeLockSentinel | null = null;
    let finished = false;

    const request = async () => {
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (finished) {
          void lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
      } catch {
        // Denied or unsupported — the tuner still works, the screen just dims.
      }
    };

    // The system drops the lock whenever the page is hidden, so take it again.
    const reacquire = () => {
      if (document.visibilityState === "visible") void request();
    };

    void request();
    document.addEventListener("visibilitychange", reacquire);

    return () => {
      finished = true;
      document.removeEventListener("visibilitychange", reacquire);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
}

/** The trace as an SVG path, newest point at the right edge, broken wherever nothing was heard. */
function tracePath(trace: readonly (number | null)[]): string {
  const step = TRACE.width / TRACE_POINTS;
  let path = "";
  let pen = "M";

  trace.forEach((cents, index) => {
    if (cents === null) {
      pen = "M";
      return;
    }
    const clamped = Math.max(-TRACE_RANGE_CENTS, Math.min(TRACE_RANGE_CENTS, cents));
    const x = TRACE.width - (trace.length - 1 - index) * step;
    const y = TRACE.middle - (clamped / TRACE_RANGE_CENTS) * TRACE.reach;
    path += `${pen}${x} ${y.toFixed(1)}`;
    pen = "L";
  });

  return path;
}

/**
 * Moves the tape and draws the trace, straight on the DOM from one animation
 * frame loop: readings arrive 25 times a second, the screen refreshes at least
 * twice as often, and re-rendering React for every frame in between would be
 * waste. The glide here is the only easing between a reading and the screen;
 * the tape has no CSS transition, so nothing is smoothed twice.
 */
function usePitchMotion(running: boolean, frequency: number | null, target: Note) {
  const notesRef = useRef<HTMLDivElement>(null);
  const ticksRef = useRef<HTMLDivElement>(null);
  const traceRef = useRef<SVGPathElement>(null);
  const liveRef = useRef({ frequency, target });
  const positionRef = useRef(target.midi);

  useEffect(() => {
    liveRef.current = { frequency, target };
  }, [frequency, target]);

  /** Puts the fractional MIDI `position` under the needle. */
  const place = useCallback((position: number) => {
    positionRef.current = position;
    if (notesRef.current) {
      notesRef.current.style.transform = `translate3d(${(-position * 100).toFixed(2)}%, 0, 0)`;
    }
    // The ticks repeat every semitone, so that layer only ever slides by one.
    if (ticksRef.current) {
      ticksRef.current.style.transform = `translate3d(${(-(position % 1) * 100).toFixed(2)}%, 0, 0)`;
    }
  }, []);

  // Microphone off: the tape just rests on the target.
  useLayoutEffect(() => {
    if (!running) place(target.midi);
  }, [running, target.midi, place]);

  useEffect(() => {
    if (!running) return;

    const trace: (number | null)[] = [];
    let sinceTracePoint = 0;
    let last = performance.now();
    let frame = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const elapsed = now - last;
      last = now;

      const live = liveRef.current;
      const goal = live.frequency === null ? live.target.midi : midiFromFrequency(live.frequency);
      const gap = goal - positionRef.current;
      if (Math.abs(gap) > SNAP_SEMITONES || Math.abs(gap) < 0.0005) {
        if (gap !== 0) place(goal);
      } else {
        place(positionRef.current + gap * (1 - Math.exp(-elapsed / GLIDE_MS)));
      }

      sinceTracePoint += elapsed;
      if (sinceTracePoint < TRACE_INTERVAL_MS) return;
      sinceTracePoint = 0;
      trace.push(
        live.frequency === null ? null : centsFrom(live.frequency, live.target.frequency),
      );
      if (trace.length > TRACE_POINTS) trace.shift();
      traceRef.current?.setAttribute("d", tracePath(trace));
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [running, place]);

  return { notesRef, ticksRef, traceRef };
}

/** The line under the big note: how far off, and off what. */
function centsLine(session: Session, target: Note, listening: boolean): string {
  const { heard } = session;
  if (!listening) return "microphone off";
  if (!heard) return "listening…";

  const fromTarget = centsFrom(heard.frequency, target.frequency);
  if (Math.abs(fromTarget) <= IN_TUNE_CENTS) return "in tune";

  // Rounded first, so a note that is dead on reads "0¢" and not "0¢ sharp".
  const fromNote = Math.round(centsFrom(heard.frequency, heard.note.frequency));
  const own =
    fromNote === 0 ? "0¢" : `${Math.abs(fromNote)}¢ ${fromNote > 0 ? "sharp" : "flat"}`;
  return heard.note.midi === target.midi
    ? own
    : `${own} · ${Math.abs(Math.round(fromTarget))}¢ from ${noteLabel(target)}`;
}

/** The tuner itself: the panel, the microphone button and the tuning selector. */
export function Tuner() {
  const [status, setStatus] = useState<Status>("idle");
  const [session, dispatch] = useReducer(sessionReducer, "standard", startSession);

  const engineRef = useRef<TunerEngine | null>(null);
  const toneRef = useRef<ReferenceTone | null>(null);
  const deafUntilRef = useRef(0);

  // The reference note leaves the speaker and comes straight back in through
  // the microphone, perfectly in tune. Readings taken while it plays are its
  // own echo, and would confirm a string nobody touched.
  const handleSample = useCallback((sample: TunerSample) => {
    const now = performance.now();
    if (now < deafUntilRef.current) return;
    dispatch({ type: "heard", frequency: sample.frequency, at: now });
  }, []);

  const enable = useCallback(async () => {
    if (status === "starting" || status === "listening") return;
    setStatus("starting");
    haptic(8, true);

    const engine = createTunerEngine(handleSample);
    engineRef.current = engine;
    const result = await engine.start();
    if (!result.ok) engine.stop();
    setStatus(result.ok ? "listening" : result.reason);
  }, [handleSample, status]);

  useEffect(
    () => () => {
      engineRef.current?.stop();
      toneRef.current?.close();
    },
    [],
  );

  // Development only: /tuner?sim=<Hz> feeds in a steady pitch as if it were
  // heard, to look at the active states without a microphone. The condition is
  // a build-time constant, so production bundles drop the whole effect.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const frequency = Number(new URLSearchParams(window.location.search).get("sim"));
    if (!(frequency > 0)) return;

    setStatus("listening");
    const timer = window.setInterval(() => handleSample({ frequency, clarity: 1 }), 40);
    return () => window.clearInterval(timer);
  }, [handleSample]);

  // One haptic for each string that locks in.
  useEffect(() => {
    if (session.confirmations > 0) haptic([14, 40, 20], true);
  }, [session.confirmations]);

  const strings = useMemo(() => tuningStrings(session.tuningId), [session.tuningId]);
  const target = strings[session.target];
  const { heard, tuned } = session;
  const listening = status === "listening";
  useScreenWakeLock(listening);

  const { notesRef, ticksRef, traceRef } = usePitchMotion(
    listening,
    heard?.frequency ?? null,
    target,
  );

  const inTune =
    heard !== null && Math.abs(centsFrom(heard.frequency, target.frequency)) <= IN_TUNE_CENTS;
  // In silence the display rests on the note to aim for, dimmed.
  const shown = heard?.note ?? target;
  const tapeNotes = useMemo(
    () =>
      Array.from({ length: TAPE_REACH * 2 + 1 }, (_, index) =>
        noteFromMidi(shown.midi - TAPE_REACH + index),
      ),
    [shown.midi],
  );
  // A string that is already locked shows a full bar for as long as it stays in tune.
  const holdProgress =
    inTune && tuned.has(session.target) ? 1 : Math.min(1, session.hold.heldMs / HOLD_MS);

  const playString = (index: number) => {
    toneRef.current ??= createReferenceTone();
    toneRef.current.play(strings[index].frequency);
    deafUntilRef.current = performance.now() + TONE_SECONDS * 1000 + DEAF_TAIL_MS;
    dispatch({ type: "pin", string: index });
    haptic(8);
  };

  return (
    <>
      <section className="tuner-panel mt-10 animate-enter" data-in-tune={inTune}>
        <div className="tuner-goal">
          <span>
            <b>String {stringNumber(strings, session.target)}</b> ·{" "}
            {stringName(strings, session.target)}
          </span>
          <span>
            {noteLabel(target)} · {target.frequency.toFixed(2)} Hz
          </span>
        </div>

        <div className="tuner-tape" aria-hidden>
          <div ref={ticksRef} className="tuner-ticks" />
          <div ref={notesRef} className="tuner-notes">
            <div className="tuner-zone" style={{ left: `${target.midi * 100}%` }} />
            {tapeNotes.map((note) => (
              <div
                key={note.midi}
                className="tuner-note"
                data-target={note.midi === target.midi}
                style={{ left: `${note.midi * 100}%` }}
              >
                <span>
                  {displayName(note.name)}
                  <small>{note.octave}</small>
                </span>
              </div>
            ))}
          </div>
          <div className="tuner-needle" data-quiet={!heard} />
        </div>

        <div className="tuner-read">
          {/* Keyed on the count, so each confirmation mounts it afresh and the pulse plays once. */}
          <div
            key={session.confirmations}
            className="tuner-big"
            data-pop={session.confirmations > 0}
            data-quiet={!heard}
          >
            {displayName(shown.name)}
            <small>{shown.octave}</small>
          </div>
          <div className="tuner-cents">{centsLine(session, target, listening)}</div>
          <div className="tuner-hold" aria-hidden>
            <i style={{ transform: `scaleX(${holdProgress})` }} />
          </div>
          <p className="tuner-coach" data-quiet={!heard}>
            {coachLine(session, strings, listening)}
          </p>
        </div>

        <div className="tuner-trace" aria-hidden>
          <svg
            viewBox={`0 0 ${TRACE.width} ${TRACE.height}`}
            preserveAspectRatio="none"
            fill="none"
          >
            <rect
              x={0}
              y={TRACE.middle - TRACE_BAND}
              width={TRACE.width}
              height={TRACE_BAND * 2}
              fill="var(--tune-ok)"
              opacity={0.18}
            />
            <path
              ref={traceRef}
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="tuner-trace-labels">
            <span>last 6 s</span>
            <span>now</span>
          </div>
        </div>

        <div className="tuner-strings">
          {strings.map((string, index) => {
            const isTuned = tuned.has(index);
            const number = stringNumber(strings, index);
            return (
              <button
                key={`${string.id}-${index}`}
                type="button"
                className="tuner-string"
                data-state={isTuned ? "tuned" : index === session.target ? "target" : "idle"}
                onClick={() => playString(index)}
                aria-label={`String ${number}, ${noteLabel(string)}${isTuned ? ", tuned" : ""}. Hear its note.`}
              >
                <small>{isTuned ? "✓" : number}</small>
                {displayName(string.name)}
              </button>
            );
          })}
        </div>
        <p className="tuner-hint">Tap a string to hear its note.</p>
      </section>

      <section className="mt-8 animate-enter" style={{ animationDelay: "70ms" }}>
        {!listening && (
          <button
            type="button"
            onClick={enable}
            disabled={status === "starting"}
            className="tuner-mic"
          >
            {status === "starting" ? "Waiting for the microphone…" : "Turn on the microphone"}
          </button>
        )}

        {(status === "denied" || status === "unsupported" || status === "failed") && (
          <p className="mt-3 text-sm text-destructive">{ERROR_COPY[status]}</p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-xs text-muted-foreground">tuning</span>
          {TUNINGS.map((tuning) => (
            <button
              key={tuning.id}
              type="button"
              className="tuner-pill"
              aria-pressed={tuning.id === session.tuningId}
              onClick={() => {
                dispatch({ type: "tuning", id: tuning.id });
                haptic(8);
              }}
            >
              {tuning.label}
            </button>
          ))}
        </div>

        {tuned.size === strings.length && (
          <p className="mt-6 text-sm text-muted-foreground">All six. Go play something.</p>
        )}
      </section>
    </>
  );
}
