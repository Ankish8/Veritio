import type { FocusEvent } from "react";

/**
 * The tabs stay at the top while the page scrolls, and on a phone the bar at
 * the bottom. A browser counts what is behind them as visible, so with the
 * keyboard the focus would get lost there.
 */
export function keepFocusInView({ target }: FocusEvent<HTMLElement>) {
  if (target.matches(":focus-visible") && isBehindBar(target)) {
    target.scrollIntoView({ block: "center" });
  }
}

function isBehindBar(target: HTMLElement): boolean {
  const { x, y, width, height } = target.getBoundingClientRect();
  let cover = document.elementFromPoint(x + width / 2, y + height / 2);
  while (cover && !cover.contains(target)) {
    if (/sticky|fixed/.test(getComputedStyle(cover).position)) return true;
    cover = cover.parentElement;
  }
  return false;
}
