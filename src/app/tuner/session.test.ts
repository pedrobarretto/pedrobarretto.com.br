import { describe, expect, it } from "vitest";
import { noteFromId } from "../../lib/tuning";
import { HOLD_MS, sessionReducer, startSession, type Session } from "./session";

const E2 = noteFromId("E2").frequency;
const A2 = noteFromId("A2").frequency;
const detuned = (frequency: number, cents: number) => frequency * 2 ** (cents / 1200);

/** Plays a steady pitch for `ms`, one reading every 40 ms like the engine does. */
function ring(session: Session, frequency: number, from: number, ms: number): Session {
  let next = session;
  for (let at = from; at <= from + ms; at += 40) {
    next = sessionReducer(next, { type: "heard", frequency, at });
  }
  return next;
}

describe("hold to confirm", () => {
  it("does not mark a string tuned the moment it lands", () => {
    const session = ring(startSession("standard"), E2, 0, HOLD_MS - 100);
    expect(session.tuned.size).toBe(0);
    expect(session.hold.heldMs).toBeGreaterThan(0);
  });

  it("confirms once, after the string has stayed in tune for the whole hold", () => {
    const session = ring(startSession("standard"), E2, 0, HOLD_MS + 400);
    expect([...session.tuned]).toEqual([0]);
    expect(session.confirmations).toBe(1);
  });

  it("starts the hold over when the pitch leaves the window", () => {
    const almost = ring(startSession("standard"), E2, 0, HOLD_MS - 100);
    const drifted = sessionReducer(almost, { type: "heard", frequency: detuned(E2, 9), at: 900 });
    expect(drifted.hold.heldMs).toBe(0);
    expect(ring(drifted, E2, 940, 400).tuned.size).toBe(0);
  });

  it("does not count the silence between two plucks", () => {
    const first = ring(startSession("standard"), E2, 0, 300);
    const second = ring(first, E2, 5000, 300);
    expect(second.hold.heldMs).toBeLessThan(HOLD_MS);
    expect(second.tuned.size).toBe(0);
  });
});

describe("target", () => {
  it("follows whichever string is nearest to what it hears", () => {
    const session = sessionReducer(startSession("standard"), {
      type: "heard",
      frequency: detuned(A2, -40),
      at: 0,
    });
    expect(session.target).toBe(1);
  });

  it("keeps a pinned string as the target until it is confirmed", () => {
    const pinned = sessionReducer(startSession("standard"), { type: "pin", string: 0 });
    const onAnother = ring(pinned, A2, 0, HOLD_MS + 400);
    expect(onAnother.target).toBe(0);
    expect(onAnother.tuned.size).toBe(0);

    const confirmed = ring(onAnother, E2, 5000, HOLD_MS + 400);
    expect([...confirmed.tuned]).toEqual([0]);
    expect(confirmed.pinned).toBeNull();
  });

  it("moves on to the next untuned string once the tuned one stops ringing", () => {
    const tuned = ring(startSession("standard"), E2, 0, HOLD_MS + 400);
    expect(tuned.target).toBe(0);
    const silent = sessionReducer(tuned, { type: "heard", frequency: null, at: 3000 });
    expect(silent.target).toBe(1);
  });

  it("forgets progress when the tuning changes", () => {
    const tuned = ring(startSession("standard"), E2, 0, HOLD_MS + 400);
    const changed = sessionReducer(tuned, { type: "tuning", id: "drop-d" });
    expect(changed).toEqual(startSession("drop-d"));
  });
});
