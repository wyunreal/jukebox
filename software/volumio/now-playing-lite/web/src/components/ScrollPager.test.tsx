import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScrollPager } from "./ScrollPager";

function Harness({ revision = 0 }) {
  const ref = useRef(null);
  return (
    <>
      <div data-testid="target" ref={ref} />
      <ScrollPager targetRef={ref} revision={revision} />
    </>
  );
}

function metrics(
  element: HTMLElement,
  { clientHeight, scrollHeight, scrollTop = 0 }: {
    clientHeight: number;
    scrollHeight: number;
    scrollTop?: number;
  },
) {
  Object.defineProperties(element, {
    clientHeight: { configurable: true, value: clientHeight },
    scrollHeight: { configurable: true, value: scrollHeight },
    scrollTop: { configurable: true, writable: true, value: scrollTop },
  });
}

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  Element.prototype.scrollBy = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ScrollPager", () => {
  it("hides itself when the list does not scroll", () => {
    const { getByTestId } = render(<Harness />);
    metrics(getByTestId("target"), { clientHeight: 300, scrollHeight: 300 });
    const pager = document.querySelector(".scroll-pager");
    expect(pager).not.toHaveClass("is-visible");
    expect(screen.getAllByRole("button", { hidden: true })).toHaveLength(2);
    for (const button of screen.getAllByRole("button", { hidden: true })) {
      expect(button).toBeDisabled();
    }
  });

  it("shows the buttons and updates their enabled state", () => {
    const { getByTestId } = render(<Harness />);
    const target = getByTestId("target");
    metrics(target, { clientHeight: 100, scrollHeight: 300 });
    act(() => {
      fireEvent.scroll(target);
    });
    const [up, down] = screen.getAllByRole("button");
    expect(document.querySelector(".scroll-pager")).toHaveClass("is-visible");
    expect(up).toBeDisabled();
    expect(down).toBeEnabled();

    target.scrollTop = 100;
    act(() => {
      fireEvent.scroll(target);
    });
    expect(up).toBeEnabled();
    expect(down).toBeEnabled();

    target.scrollTop = 200;
    act(() => {
      fireEvent.scroll(target);
    });
    expect(up).toBeEnabled();
    expect(down).toBeDisabled();
  });

  it("scrolls by pages with the buttons", () => {
    const { getByTestId } = render(<Harness />);
    const target = getByTestId("target");
    metrics(target, { clientHeight: 100, scrollHeight: 300, scrollTop: 100 });
    act(() => {
      fireEvent.scroll(target);
    });
    const [up, down] = screen.getAllByRole("button");
    fireEvent.click(down);
    expect(Element.prototype.scrollBy).toHaveBeenLastCalledWith({
      top: 90,
      behavior: "smooth",
    });
    fireEvent.click(up);
    expect(Element.prototype.scrollBy).toHaveBeenLastCalledWith({
      top: -90,
      behavior: "smooth",
    });
  });

  it("recomputes on revision and window resize", () => {
    const { getByTestId, rerender } = render(<Harness revision={0} />);
    const target = getByTestId("target");
    metrics(target, { clientHeight: 100, scrollHeight: 300 });
    rerender(<Harness revision={1} />);
    expect(document.querySelector(".scroll-pager")).toHaveClass("is-visible");

    rerender(<Harness revision={2} />);
    act(() => {
      fireEvent(window, new Event("resize"));
    });
    expect(document.querySelector(".scroll-pager")).toHaveClass("is-visible");
  });

  it("handles a missing target and missing scrollBy", () => {
    render(<ScrollPager targetRef={{ current: null }} revision={0} />);
    expect(document.querySelector(".scroll-pager")).not.toHaveClass("is-visible");

    const { unmount } = render(<Harness />);
    unmount();
  });

  it("does nothing when the page buttons have no target", () => {
    const { rerender } = render(<ScrollPager targetRef={{ current: null }} revision={0} />);
    const buttons = screen.getAllByRole("button", { hidden: true });
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    expect(Element.prototype.scrollBy).not.toHaveBeenCalled();
    rerender(<ScrollPager targetRef={{ current: null }} revision={1} />);
  });

  it("ignores a page click after the target disappears", () => {
    const target = document.createElement("div");
    metrics(target, { clientHeight: 100, scrollHeight: 300, scrollTop: 100 });
    const ref: { current: HTMLElement | null } = { current: target };
    const { container } = render(<ScrollPager targetRef={ref} revision={0} />);
    act(() => {
      fireEvent.scroll(target);
    });
    expect(screen.getAllByRole("button", { hidden: true })[1]).toBeEnabled();
    ref.current = null;
    fireEvent.click(container.querySelectorAll(".scroll-pager button")[1]);
    expect(Element.prototype.scrollBy).not.toHaveBeenCalled();
  });
});
