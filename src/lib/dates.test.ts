import { describe, expect, it } from "vitest";
import { formatShortDate } from "./dates";

describe("formatShortDate", () => {
  it("puts the month first in English and the day first in Portuguese", () => {
    expect(formatShortDate("2026-11-30")).toBe("Nov 30");
    expect(formatShortDate("2026-11-30", "pt")).toBe("30 nov");
  });
});
