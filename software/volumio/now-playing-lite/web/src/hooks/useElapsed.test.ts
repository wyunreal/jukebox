import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useElapsed } from "./useElapsed";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useElapsed", () => {
  it("handles a missing state", () => {
    const { result } = renderHook(() => useElapsed(null));
    expect(result.current).toEqual({ elapsed: 0, duration: 0 });
  });

  it("interpolates elapsed time while playing and caps it at duration", () => {
    const state = {
      seek: 30_000,
      status: "play",
      duration: 60,
      uri: "one",
      title: "One",
    };
    const { result } = renderHook(() => useElapsed(state));
    expect(result.current.elapsed).toBeCloseTo(30, 5);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.elapsed).toBeCloseTo(31, 5);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current.elapsed).toBe(60);
  });

  it("does not interpolate when paused or stopped", () => {
    const state = { seek: 10_000, status: "pause", duration: 100, uri: "one" };
    const { result, rerender } = renderHook(({ value }) => useElapsed(value), {
      initialProps: { value: state },
    });
    expect(result.current.elapsed).toBe(10);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.elapsed).toBe(10);

    rerender({ value: { ...state, status: "stop" } });
    expect(result.current.elapsed).toBe(10);
  });

  it("uses the new seek value when state changes", () => {
    const { result, rerender } = renderHook(({ value }) => useElapsed(value), {
      initialProps: { value: { seek: 1000, status: "play", duration: 100, uri: "a" } },
    });
    rerender({ value: { seek: 50_000, status: "play", duration: 100, uri: "b" } });
    expect(result.current.elapsed).toBeCloseTo(50, 5);
  });

  it("clears its interval on unmount and when playback stops", () => {
    const { rerender, unmount } = renderHook(({ value }) => useElapsed(value), {
      initialProps: { value: { seek: 0, status: "play", duration: 100, uri: "a" } },
    });
    rerender({ value: { seek: 0, status: "pause", duration: 100, uri: "a" } });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("falls back from uri to title and then to an empty key", () => {
    const first = renderHook(() =>
      useElapsed({ seek: 1000, status: "pause", duration: 10, title: "Title" }),
    );
    expect(first.result.current.elapsed).toBe(1);
    first.unmount();

    const second = renderHook(() => useElapsed({ seek: 2000, status: "pause" }));
    expect(second.result.current.elapsed).toBe(2);
  });

  it("handles a missing duration", () => {
    const { result } = renderHook(() =>
      useElapsed({ seek: 5000, status: "play", uri: "a" }),
    );
    expect(result.current.duration).toBe(0);
    expect(result.current.elapsed).toBeGreaterThanOrEqual(5);
  });
});
