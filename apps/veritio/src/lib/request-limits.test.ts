import { describe, expect, it } from "vitest";
import { hasMoreElementsThan } from "./request-limits";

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
