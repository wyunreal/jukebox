import { describe, expect, it } from "vitest";
import { formatTime, potToastText } from "./format";

describe("formatTime", () => {
  it("returns 0:00 for invalid or non-positive values", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(-10)).toBe("0:00");
    expect(formatTime(Number.NaN)).toBe("0:00");
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe("0:00");
    expect(formatTime(undefined)).toBe("0:00");
  });

  it("formats minutes and seconds", () => {
    expect(formatTime(1)).toBe("0:01");
    expect(formatTime(61)).toBe("1:01");
    expect(formatTime(59.9)).toBe("0:59");
  });

  it("formats hours", () => {
    expect(formatTime(3600)).toBe("1:00:00");
    expect(formatTime(3661)).toBe("1:01:01");
  });
});

describe("potToastText", () => {
  it("returns null without a recognised message", () => {
    expect(potToastText(null)).toBeNull();
    expect(potToastText({})).toBeNull();
    expect(potToastText({ type: "volume" })).toBeNull();
  });

  it("formats balance", () => {
    expect(potToastText({ type: "balance", pan: 0 })).toEqual({
      label: "Balance",
      value: "C",
      unit: "",
    });
    expect(potToastText({ type: "balance", pan: -0.5 })).toEqual({
      label: "Balance",
      value: "L 50",
      unit: "",
    });
    expect(potToastText({ type: "balance", pan: 0.42 })).toEqual({
      label: "Balance",
      value: "R 42",
      unit: "",
    });
    expect(potToastText({ type: "balance", pan: 2 })).toEqual({
      label: "Balance",
      value: "R 100",
      unit: "",
    });
    expect(potToastText({ type: "balance", pan: -2 })).toEqual({
      label: "Balance",
      value: "L 100",
      unit: "",
    });
  });

  it("formats bass and treble with clamping and default max", () => {
    expect(potToastText({ type: "bass", db: 2.34, max: 8 })).toEqual({
      label: "Graves",
      value: "+2.3",
      unit: "dB",
    });
    expect(potToastText({ type: "treble", db: -2, max: 8 })).toEqual({
      label: "Agudos",
      value: "-2.0",
      unit: "dB",
    });
    expect(potToastText({ type: "bass", db: 99, max: 8 })).toEqual({
      label: "Graves",
      value: "+8.0",
      unit: "dB",
    });
    expect(potToastText({ type: "bass", db: 99, max: 0 })).toEqual({
      label: "Graves",
      value: "+8.0",
      unit: "dB",
    });
    expect(potToastText({ type: "bass", db: Number.NaN, max: 8 })).toEqual({
      label: "Graves",
      value: "0.0",
      unit: "dB",
    });
  });
});
