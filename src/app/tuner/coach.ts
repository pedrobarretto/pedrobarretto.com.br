import { centsFrom, displayName, type Note } from "../../lib/tuning";
import { IN_TUNE_CENTS, nextUntuned, type Session } from "./session";

/** Past this many cents sharp it is quicker to drop below the note and start again. */
const WELL_SHARP_CENTS = 25;

/** "E2", "C♯3": a note the way the tuner prints it. */
export const noteLabel = (note: Note): string => `${displayName(note.name)}${note.octave}`;

/** Strings are counted the way guitarists do: 6 is the thickest, 1 the thinnest. */
export const stringNumber = (strings: readonly Note[], index: number): number =>
  strings.length - index;

/** "low E", "A", "high E": how you'd say which string, next to its number. */
export function stringName(strings: readonly Note[], index: number): string {
  const name = displayName(strings[index].name);
  if (index === 0) return `low ${name}`;
  return index === strings.length - 1 ? `high ${name}` : name;
}

/**
 * One plain sentence about what to do with the peg. It always steers the
 * player to arrive at the note from below: a string tuned up into pitch has
 * its slack taken out and stays there, one tuned down slips flat.
 */
export function coachLine(
  session: Session,
  strings: readonly Note[],
  listening: boolean,
): string {
  const { heard, target, tuned } = session;
  const goal = noteLabel(strings[target]);

  if (!listening) return "Turn on the microphone, then play one string at a time.";

  if (!heard) {
    return tuned.size === strings.length
      ? "Play any string to check it again."
      : `Play string ${stringNumber(strings, target)}, ${stringName(strings, target)}, and let it ring.`;
  }

  const offset = centsFrom(heard.frequency, strings[target].frequency);

  if (Math.abs(offset) <= IN_TUNE_CENTS) {
    if (!tuned.has(target)) return "There. Hold it for a second.";
    const next = nextUntuned(strings.length, tuned, target);
    return next === null
      ? `${goal} is locked.`
      : `${goal} is locked. Next up: string ${stringNumber(strings, next)}, ${displayName(strings[next].name)}.`;
  }

  if (offset < 0) {
    return heard.note.midi < strings[target].midi
      ? `You're on ${noteLabel(heard.note)}, below ${goal}. Tighten the peg, about a quarter turn at a time.`
      : "Almost. Tighten slowly and let the string ring between turns.";
  }

  return offset > WELL_SHARP_CENTS
    ? `Too far. Loosen it until you're below ${goal}, then come back up.`
    : "A touch sharp. Drop just below the note and tune up into it. It holds better.";
}
