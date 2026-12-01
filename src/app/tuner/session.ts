// Relative imports, so this file runs under vitest without the "@/" alias.
import {
  centsFrom,
  nearestNote,
  tuningStrings,
  type Note,
  type TuningId,
} from "../../lib/tuning";

/**
 * A tuning session: which string we're aiming at, how long it has been held in
 * tune, and which ones are done. All of it is a pure reducer over the readings
 * the engine hands out, so the rules can be tested without a microphone.
 */

/** A guitar is comfortably tunable to this; anything tighter is peg-turning theatre. */
export const IN_TUNE_CENTS = 4;
/** How long a string has to stay inside the window before it counts as tuned. */
export const HOLD_MS = 900;
/** The most one reading may add to the hold. A gap between readings is not evidence. */
const HOLD_STEP_MS = 100;

export type Hold = {
  readonly heldMs: number;
  /** When the last in-tune reading arrived, or null before the first one. */
  readonly lastAt: number | null;
};

export const NOT_HOLDING: Hold = { heldMs: 0, lastAt: null };

/** Counts time spent in tune, one reading at a time. Any reading outside the window starts over. */
export function advanceHold(hold: Hold, inTune: boolean, at: number): Hold {
  if (!inTune) return NOT_HOLDING;
  const step = hold.lastAt === null ? 0 : Math.min(at - hold.lastAt, HOLD_STEP_MS);
  return { heldMs: hold.heldMs + step, lastAt: at };
}

/** The first string still to tune after `after`, wrapping round. Null once all are done. */
export function nextUntuned(
  count: number,
  tuned: ReadonlySet<number>,
  after: number,
): number | null {
  for (let step = 1; step <= count; step += 1) {
    const index = (after + step) % count;
    if (!tuned.has(index)) return index;
  }
  return null;
}

type TargetQuery = {
  readonly strings: readonly Note[];
  readonly tuned: ReadonlySet<number>;
  /** The string a tapped chip locked in, if any. */
  readonly pinned: number | null;
  readonly previous: number;
  readonly frequency: number | null;
};

/**
 * Which string the player is working on. A pinned string wins; otherwise it is
 * the one nearest to what we hear, so strings can be tuned in any order. In
 * silence the last target stays, until it has been tuned and the next one is due.
 */
export function pickTarget({ strings, tuned, pinned, previous, frequency }: TargetQuery): number {
  if (pinned !== null) return pinned;

  if (frequency === null) {
    return tuned.has(previous) ? (nextUntuned(strings.length, tuned, previous) ?? previous) : previous;
  }

  return strings.reduce(
    (nearest, string, index) =>
      Math.abs(centsFrom(frequency, string.frequency)) <
      Math.abs(centsFrom(frequency, strings[nearest].frequency))
        ? index
        : nearest,
    0,
  );
}

export type Session = {
  readonly tuningId: TuningId;
  /** Indexes into the tuning's strings, thickest first. */
  readonly tuned: ReadonlySet<number>;
  readonly pinned: number | null;
  readonly target: number;
  /** What is sounding right now, or null in silence. */
  readonly heard: { readonly frequency: number; readonly note: Note } | null;
  readonly hold: Hold;
  /** Goes up by one each time a string is confirmed; the UI celebrates on change. */
  readonly confirmations: number;
};

export type SessionAction =
  | { readonly type: "heard"; readonly frequency: number | null; readonly at: number }
  | { readonly type: "pin"; readonly string: number }
  | { readonly type: "tuning"; readonly id: TuningId };

export const startSession = (tuningId: TuningId): Session => ({
  tuningId,
  tuned: new Set(),
  pinned: null,
  target: 0,
  heard: null,
  hold: NOT_HOLDING,
  confirmations: 0,
});

export function sessionReducer(session: Session, action: SessionAction): Session {
  switch (action.type) {
    case "tuning":
      // A different tuning is a different job: progress starts over.
      return startSession(action.id);

    case "pin":
      // The chip also plays its reference note, so whatever was on screen is
      // about to be drowned out. A tuned string has nothing left to pin.
      return {
        ...session,
        heard: null,
        hold: NOT_HOLDING,
        ...(session.tuned.has(action.string)
          ? {}
          : { pinned: action.string, target: action.string }),
      };

    case "heard": {
      const strings = tuningStrings(session.tuningId);
      const target = pickTarget({ ...session, strings, previous: session.target, frequency: action.frequency });

      if (action.frequency === null) {
        return { ...session, target, heard: null, hold: NOT_HOLDING };
      }

      const inTune =
        Math.abs(centsFrom(action.frequency, strings[target].frequency)) <= IN_TUNE_CENTS;
      const hold = advanceHold(
        target === session.target ? session.hold : NOT_HOLDING,
        inTune,
        action.at,
      );
      const heard = {
        frequency: action.frequency,
        note: nearestNote(action.frequency, session.heard?.note).note,
      };

      if (hold.heldMs < HOLD_MS || session.tuned.has(target)) {
        return { ...session, target, hold, heard };
      }

      return {
        ...session,
        target,
        hold,
        heard,
        tuned: new Set(session.tuned).add(target),
        pinned: null,
        confirmations: session.confirmations + 1,
      };
    }
  }
}
