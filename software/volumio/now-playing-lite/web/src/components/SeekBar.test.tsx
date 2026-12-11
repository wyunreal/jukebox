import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SeekBar } from "./SeekBar";

function renderBar(
  props: Partial<{
    elapsed: number;
    duration: number;
    onSeek: (seconds: number) => void;
    disabled: boolean;
  }> = {},
) {
  const onSeek = vi.fn<(seconds: number) => void>();
  const utils = render(
    <SeekBar elapsed={25} duration={100} onSeek={onSeek} {...props} />,
  );
  const bar = utils.container.querySelector(".seek") as HTMLDivElement;
  const getBoundingClientRect = vi.spyOn(bar, "getBoundingClientRect").mockReturnValue({
    left: 100,
    width: 200,
    top: 0,
    right: 300,
    bottom: 56,
    height: 56,
    x: 100,
    y: 0,
    toJSON: () => ({}),
  });
  return { ...utils, bar, onSeek, getBoundingClientRect };
}

function thumb(container: HTMLElement): string {
  return container.querySelector<HTMLElement>(".seek-thumb")!.style.left;
}

function pointer(type: string, clientX: number): MouseEvent {
  return new MouseEvent(type, { bubbles: true, clientX });
}

describe("SeekBar", () => {
  it("renders the elapsed position", () => {
    const { bar, container } = renderBar();
    expect(bar).toHaveAttribute("role", "slider");
    expect(bar).toHaveAttribute("aria-valuenow", "25");
    expect(thumb(container)).toBe("25%");
  });

  it("previews a pointer drag and seeks on release", () => {
    const { bar, container, onSeek } = renderBar();
    fireEvent(bar, pointer("pointerdown", 140));
    expect(thumb(container)).toBe("20%");
    expect(bar).toHaveAttribute("aria-valuenow", "20");

    fireEvent(bar, pointer("pointermove", 240));
    expect(thumb(container)).toBe("70%");
    expect(bar).toHaveAttribute("aria-valuenow", "70");

    fireEvent(bar, pointer("pointerup", 300));
    expect(onSeek).toHaveBeenCalledWith(100);
    expect(thumb(container)).toBe("25%");
  });

  it("clamps the drag to the bar", () => {
    const { bar, container, onSeek } = renderBar();
    fireEvent(bar, pointer("pointerdown", -100));
    expect(thumb(container)).toBe("0%");
    fireEvent(bar, pointer("pointermove", 900));
    expect(thumb(container)).toBe("100%");
    fireEvent(bar, pointer("pointerup", 900));
    expect(onSeek).toHaveBeenCalledWith(100);
  });

  it("ignores pointer moves when not dragging", () => {
    const { bar, container } = renderBar();
    fireEvent(bar, pointer("pointermove", 240));
    expect(thumb(container)).toBe("25%");
    fireEvent(bar, pointer("pointerup", 240));
    expect(thumb(container)).toBe("25%");
  });

  it("cancels a drag without seeking", () => {
    const { bar, container, onSeek } = renderBar();
    fireEvent(bar, pointer("pointerdown", 140));
    fireEvent(bar, new Event("pointercancel", { bubbles: true }));
    expect(thumb(container)).toBe("25%");
    fireEvent(bar, pointer("pointerdown", 140));
    fireEvent(bar, new Event("lostpointercapture", { bubbles: true }));
    expect(thumb(container)).toBe("25%");
    expect(onSeek).not.toHaveBeenCalled();
  });

  it("handles a zero-width bar", () => {
    const { bar, container, getBoundingClientRect } = renderBar();
    getBoundingClientRect.mockReturnValue({
      left: 100,
      width: 0,
      top: 0,
      right: 100,
      bottom: 0,
      height: 0,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent(bar, pointer("pointerdown", 140));
    expect(thumb(container)).toBe("0%");
  });

  it("survives a setPointerCapture failure", () => {
    const { bar, container } = renderBar();
    vi.spyOn(bar, "setPointerCapture").mockImplementation(() => {
      throw new Error("not supported");
    });
    fireEvent(bar, pointer("pointerdown", 140));
    expect(thumb(container)).toBe("20%");
  });

  it("supports keyboard seeking", () => {
    const { bar, onSeek } = renderBar();
    fireEvent.keyDown(bar, { key: "ArrowLeft" });
    expect(onSeek).toHaveBeenLastCalledWith(20);
    fireEvent.keyDown(bar, { key: "ArrowRight" });
    expect(onSeek).toHaveBeenLastCalledWith(30);
    fireEvent.keyDown(bar, { key: "Home" });
    expect(onSeek).toHaveBeenLastCalledWith(0);
    fireEvent.keyDown(bar, { key: "End" });
    expect(onSeek).toHaveBeenLastCalledWith(100);
    fireEvent.keyDown(bar, { key: "Enter" });
    expect(onSeek).toHaveBeenCalledTimes(4);
  });

  it("clamps keyboard seeking to the track", () => {
    const low = renderBar({ elapsed: 2 });
    fireEvent.keyDown(low.bar, { key: "ArrowLeft" });
    expect(low.onSeek).toHaveBeenLastCalledWith(0);
    low.unmount();

    const high = renderBar({ elapsed: 99 });
    fireEvent.keyDown(high.bar, { key: "ArrowRight" });
    expect(high.onSeek).toHaveBeenLastCalledWith(100);
  });

  it("is disabled without a duration or when explicitly disabled", () => {
    const noDuration = renderBar({ duration: 0 });
    expect(noDuration.bar).toHaveClass("is-disabled");
    expect(noDuration.bar).toHaveAttribute("aria-disabled", "true");
    fireEvent(noDuration.bar, pointer("pointerdown", 140));
    fireEvent.keyDown(noDuration.bar, { key: "ArrowRight" });
    expect(noDuration.onSeek).not.toHaveBeenCalled();
    expect(thumb(noDuration.container)).toBe("0%");
    noDuration.unmount();

    const disabled = renderBar({ disabled: true });
    expect(disabled.bar).toHaveClass("is-disabled");
    fireEvent(disabled.bar, pointer("pointerdown", 140));
    expect(disabled.onSeek).not.toHaveBeenCalled();
  });
});
