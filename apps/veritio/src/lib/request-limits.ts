/**
 * What one request may carry, shared by the REST API and the MCP server.
 *
 * Checking a list against a schema takes far more memory than receiving it, so
 * both limits apply before any schema sees the input.
 */

/** Largest request body, in bytes. */
export const MAX_REQUEST_BODY_BYTES = 2 * 1024 * 1024;

/**
 * Most list items and object keys in one input, nested ones included.
 *
 * The largest write is 500 content items, which leaves 100 values for each:
 * room for a question with more than 20 labelled options.
 */
export const MAX_INPUT_ELEMENTS = 50_000;

/** Whether `value` holds more than `max` list items and object keys at any depth. */
export function hasMoreElementsThan(value: unknown, max: number): boolean {
  let count = 0;
  const pending: unknown[] = [value];

  while (pending.length > 0) {
    const current = pending.pop();
    if (current === null || typeof current !== "object") continue;

    const children = Array.isArray(current) ? current : Object.values(current);
    count += children.length;
    if (count > max) return true;

    for (const child of children) {
      if (child !== null && typeof child === "object") pending.push(child);
    }
  }

  return false;
}
