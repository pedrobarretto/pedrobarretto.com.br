import { describe, expect, it } from "vitest";
import { chunkParagraphs, getParagraphTimings, mergeTimings } from "./narrate.ts";
import type { Alignment } from "./narrate.ts";

/** An alignment where every character lasts one second. */
function alignmentFor(characters: string[]): Alignment {
  return {
    characters,
    character_start_times_seconds: characters.map((_, index) => index),
    character_end_times_seconds: characters.map((_, index) => index + 1),
  };
}

describe("getParagraphTimings", () => {
  it("maps each paragraph to the times of its first and last character", () => {
    const paragraphs = ["Hi.", "Bye!"];

    expect(
      getParagraphTimings(paragraphs, alignmentFor([..."Hi.\n\nBye!"])),
    ).toEqual([
      { start: 0, end: 3 },
      { start: 5, end: 9 },
    ]);
  });

  it("stays aligned when the API reports an emoji as a single character", () => {
    const paragraphs = ["A🎸", "B"];

    // Spread splits by code point: the guitar is one entry, two UTF-16 units.
    expect(getParagraphTimings(paragraphs, alignmentFor([..."A🎸\n\nB"]))).toEqual([
      { start: 0, end: 2 },
      { start: 4, end: 5 },
    ]);
  });

  it("refuses an alignment for different text", () => {
    expect(() => getParagraphTimings(["Hi."], alignmentFor([..."Hello."]))).toThrow();
  });
});

describe("chunkParagraphs", () => {
  it("splits at paragraph boundaries, counting the breaks between them", () => {
    // "aaaa" + break + "bbbb" is 10 characters: one over the limit.
    expect(chunkParagraphs(["aaaa", "bbbb", "cc"], 9)).toEqual([
      ["aaaa"],
      ["bbbb", "cc"],
    ]);
  });
});

describe("mergeTimings", () => {
  it("offsets each part by the audio that came before it", () => {
    expect(
      mergeTimings([
        { duration: 10, paragraphs: [{ start: 0, end: 9.5 }] },
        { duration: 4, paragraphs: [{ start: 0.25, end: 3 }] },
      ]),
    ).toEqual({
      duration: 14,
      paragraphs: [
        { start: 0, end: 9.5 },
        { start: 10.25, end: 13 },
      ],
    });
  });
});
