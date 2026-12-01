import { describe, expect, it } from "vitest";
import { createPitchDetector } from "./pitch";
import { noteFromId, type NoteId } from "./tuning";

/**
 * The accuracy bench: synthetic plucked strings, run through the detector with
 * the window and sample rates the engine really uses (48 kHz and 44.1 kHz
 * hardware, both decimated by two).
 */

const WINDOW_SIZE = 4096;
const WORKING_RATES = [24_000, 22_050];
const STANDARD: readonly NoteId[] = ["E2", "A2", "D3", "G3", "B3", "E4"];
const DETUNINGS = [0, -5, 5, -20, 20, -45, 45];
/** Seconds after the pluck at which the window starts: mid-attack and well into the decay. */
const OFFSETS = [0.08, 0.9];

/** Stiffness of a steel string: partial k sits at k·f·√(1 + B·k²), slightly sharp. */
const INHARMONICITY = 1e-4;
/** The engine low-passes at 1.8 kHz, so nothing much above that reaches the detector. */
const BAND_LIMIT = 1800;
const NOISE_LEVEL = 0.01;

/** Small seeded PRNG, so a failure reproduces. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const partialFrequency = (fundamental: number, k: number): number =>
  k * fundamental * Math.sqrt(1 + INHARMONICITY * k * k);

/**
 * One window of a plucked string: decaying partials (the high ones louder at
 * first and dying sooner), each slightly sharp of its multiple, random phases,
 * and a bed of noise.
 */
function pluck(fundamental: number, sampleRate: number, startAt: number, seed: number) {
  const random = mulberry32(seed);
  const samples = new Float32Array(WINDOW_SIZE);

  for (let k = 1; partialFrequency(fundamental, k) < BAND_LIMIT; k += 1) {
    const omega = (2 * Math.PI * partialFrequency(fundamental, k)) / sampleRate;
    const amplitude = 1 / k;
    const decay = 1.2 + 0.5 * k;
    const phase = random() * 2 * Math.PI;
    for (let i = 0; i < WINDOW_SIZE; i += 1) {
      const t = startAt + i / sampleRate;
      samples[i] += amplitude * Math.exp(-decay * t) * Math.sin(omega * i + phase);
    }
  }

  for (let i = 0; i < WINDOW_SIZE; i += 1) samples[i] += (random() * 2 - 1) * NOISE_LEVEL;
  return samples;
}

const cents = (measured: number, truth: number): number => 1200 * Math.log2(measured / truth);

describe("createPitchDetector on synthetic plucked strings", () => {
  const cases = WORKING_RATES.flatMap((sampleRate) =>
    STANDARD.flatMap((id) =>
      DETUNINGS.flatMap((detune) => OFFSETS.map((startAt) => ({ sampleRate, id, detune, startAt }))),
    ),
  );

  const results = cases.map(({ sampleRate, id, detune, startAt }, index) => {
    const detect = createPitchDetector({ sampleRate, windowSize: WINDOW_SIZE });
    const played = noteFromId(id).frequency * 2 ** (detune / 1200);
    // What a tuner should report is the fundamental itself, stiffness included.
    const truth = partialFrequency(played, 1);
    const reading = detect(pluck(played, sampleRate, startAt, index + 1));
    return {
      label: `${id} ${detune >= 0 ? "+" : ""}${detune}¢ @${sampleRate} t=${startAt}`,
      clarity: reading?.clarity ?? 0,
      error: reading ? cents(reading.frequency, truth) : Number.NaN,
    };
  });

  it("reads every string within two cents, on the right octave", () => {
    const off = results.filter((result) => !(Math.abs(result.error) < 2));
    expect(off.map((result) => `${result.label}: ${result.error.toFixed(2)}¢`)).toEqual([]);
  });

  it("is confident enough to pass the engine's clarity gate", () => {
    const unsure = results.filter((result) => result.clarity < 0.9);
    expect(unsure.map((result) => `${result.label}: ${result.clarity.toFixed(3)}`)).toEqual([]);
  });
});
