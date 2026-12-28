/**
 * What one request may carry: to the REST API and the MCP server, and to the backend.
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

/**
 * Most values in one request to the backend, where every object counts as at
 * least MIN_VALUES_PER_OBJECT. An endpoint that needs more sets `maxBodyValues`
 * on its trigger.
 *
 * The largest upload without its own limit, 10,000 eye tracking points, counts
 * about 110,000.
 */
export const MAX_BACKEND_BODY_VALUES = 250_000;

/**
 * Every missing field is an error of its own, so an empty object can cost as
 * much to check as a filled one. List items have at most 8 required fields.
 */
const MIN_VALUES_PER_OBJECT = 10;

/**
 * Whether `value` holds more than `max` list items and object keys at any depth.
 * Each object counts as at least `minPerObject`.
 */
export function hasMoreElementsThan(
  value: unknown,
  max: number,
  minPerObject = 0,
): boolean {
  let count = 0;
  const pending: unknown[] = [value];

  while (pending.length > 0) {
    const current = pending.pop();
    if (current === null || typeof current !== "object") continue;

    const isList = Array.isArray(current);
    const children = isList ? current : Object.values(current);
    count += isList ? children.length : Math.max(children.length, minPerObject);
    if (count > max) return true;

    for (const child of children) {
      if (child !== null && typeof child === "object") pending.push(child);
    }
  }

  return false;
}

/** Whether a body holds more values than the backend should check. */
export function isBackendBodyTooLarge(
  body: unknown,
  max = MAX_BACKEND_BODY_VALUES,
): boolean {
  if (typeof body !== "string") {
    return hasMoreElementsThan(body, max, MIN_VALUES_PER_OBJECT);
  }

  // Some handlers parse text themselves. At most, text counts 11 values in 3
  // characters (`{},` repeated), so short text never needs parsing here.
  if (body.length * 4 <= max) return false;
  try {
    return hasMoreElementsThan(JSON.parse(body), max, MIN_VALUES_PER_OBJECT);
  } catch {
    return false; // Not JSON, so there is nothing to count
  }
}
