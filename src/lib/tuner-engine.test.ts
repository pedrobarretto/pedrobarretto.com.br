import { describe, expect, it } from "vitest";
import { clarityGate, loudnessGate, QUIET_FLOOR, trackNoiseFloor } from "./tuner-engine";

/** Feeds the same window loudness for a number of detection passes. */
const settle = (floor: number, rms: number, passes: number, showingNote = false): number =>
  Array.from({ length: passes }).reduce<number>(
    (current) => trackNoiseFloor(current, rms, showingNote),
    floor,
  );

describe("noise floor", () => {
  it("leaves the fixed gate in charge of a quiet room", () => {
    const floor = settle(QUIET_FLOOR, 0.0002, 100);
    expect(floor).toBe(QUIET_FLOOR);
    expect(loudnessGate(floor)).toBeCloseTo(0.004);
  });

  it("learns a noisy room within a couple of seconds and gates above it", () => {
    const room = 0.02;
    const floor = settle(QUIET_FLOOR, room, 75);
    expect(floor).toBeCloseTo(room);
    expect(loudnessGate(floor)).toBeGreaterThan(room * 2);
  });

  it("barely moves under a ringing string", () => {
    const eightSeconds = 200;
    const floor = settle(QUIET_FLOOR, 0.1, eightSeconds, true);
    expect(loudnessGate(floor)).toBeLessThan(0.01);
  });

  it("comes back down quickly when the room goes quiet", () => {
    expect(settle(0.02, 0.001, 10)).toBeLessThan(0.0015);
  });
});

describe("clarity hysteresis", () => {
  it("holds a note that is showing to a lower bar than a new one", () => {
    const decaying = 0.85;
    expect(decaying >= clarityGate(false)).toBe(false);
    expect(decaying >= clarityGate(true)).toBe(true);
  });
});
