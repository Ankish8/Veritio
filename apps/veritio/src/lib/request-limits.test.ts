import { describe, expect, it } from "vitest";
import { hasMoreElementsThan, isBackendBodyTooLarge } from "./request-limits";

describe("hasMoreElementsThan", () => {
  it("counts list items and object keys", () => {
    expect(hasMoreElementsThan([1, 2, 3], 3)).toBe(false);
    expect(hasMoreElementsThan([1, 2, 3], 2)).toBe(true);
    expect(hasMoreElementsThan({ a: 1, b: 2 }, 2)).toBe(false);
    expect(hasMoreElementsThan({ a: 1, b: 2 }, 1)).toBe(true);
  });

  it("counts nested values", () => {
    // 1 key + 2 items + 3 keys
    const nested = { items: [{ label: "A", tags: null }, { label: "B" }] };
    expect(hasMoreElementsThan(nested, 6)).toBe(false);
    expect(hasMoreElementsThan(nested, 5)).toBe(true);
  });

  it("counts nothing in a single value", () => {
    for (const value of [undefined, null, "text", 5, true]) {
      expect(hasMoreElementsThan(value, 0)).toBe(false);
    }
  });

  it("handles deep nesting without overflowing the stack", () => {
    let deep: unknown = [];
    for (let i = 0; i < 100_000; i++) deep = [deep];
    expect(hasMoreElementsThan(deep, 100_000)).toBe(false);
    expect(hasMoreElementsThan(deep, 99_999)).toBe(true);
  });
});

describe("isBackendBodyTooLarge", () => {
  // 1 for the key, then 11 for each empty object: itself and its possible errors
  const emptyObjects = (count: number) => ({ responses: Array(count).fill({}) });

  it("counts an empty object as much as one with ten keys", () => {
    expect(isBackendBodyTooLarge(emptyObjects(10), 10 + 110)).toBe(false);
    expect(isBackendBodyTooLarge(emptyObjects(10), 10 + 109)).toBe(true);

    const filled = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9, j: 10 };
    expect(isBackendBodyTooLarge([filled], 11)).toBe(false);
    expect(isBackendBodyTooLarge([{ ...filled, k: 11 }], 11)).toBe(true);
  });

  it("accepts the largest eye tracking upload and refuses a huge list", () => {
    const points = Array(10_000).fill({ x: 1, y: 2, t: 3 });
    expect(isBackendBodyTooLarge({ gaze_points: points })).toBe(false);
    expect(isBackendBodyTooLarge(emptyObjects(25_000))).toBe(true);
    expect(isBackendBodyTooLarge({ responses: Array(250_001).fill(0) })).toBe(true);
  });

  it("counts a body that arrives as text", () => {
    expect(isBackendBodyTooLarge(JSON.stringify(emptyObjects(25_000)))).toBe(true);
    expect(isBackendBodyTooLarge(JSON.stringify(emptyObjects(20_000)))).toBe(false);
    expect(isBackendBodyTooLarge(JSON.stringify({ html: "x".repeat(1_000_000) }))).toBe(false);
  });

  it("leaves other text and empty bodies to the handler", () => {
    expect(isBackendBodyTooLarge("{".repeat(1_000_000))).toBe(false);
    expect(isBackendBodyTooLarge("")).toBe(false);
    expect(isBackendBodyTooLarge(undefined)).toBe(false);
    expect(isBackendBodyTooLarge(null)).toBe(false);
  });
});
