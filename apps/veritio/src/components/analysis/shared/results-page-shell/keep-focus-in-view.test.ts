// @vitest-environment jsdom
import type { FocusEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepFocusInView } from "./keep-focus-in-view";

const scrollIntoView = vi.fn();

/** Puts the focus on the button while the element with the given id lies on top of it. */
function focusBehind(coverId: string) {
  document.elementFromPoint = () => document.getElementById(coverId);
  const button = document.querySelector("button")!;
  button.scrollIntoView = scrollIntoView;
  button.focus();
  keepFocusInView({ target: button } as unknown as FocusEvent<HTMLElement>);
}

describe("keepFocusInView", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div style="position: sticky"><span id="tab">Overview</span></div>
      <label id="label"><span id="mark">P1</span><button><span id="inside">P1</span></button></label>`;
  });
  afterEach(() => scrollIntoView.mockReset());

  it("moves what is behind a sticky bar to the middle", () => {
    focusBehind("tab");
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "center" });
  });

  it.each(["inside", "label", "mark"])(
    "leaves the page alone when only %s is on top",
    (id) => {
      focusBehind(id);
      expect(scrollIntoView).not.toHaveBeenCalled();
    },
  );

  it("leaves the page alone when the element is outside the window", () => {
    focusBehind("nothing");
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
