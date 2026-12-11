import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getQueue } from "../lib/volumio";
import type { QueueItem } from "../lib/types";
import { useQueue } from "./useQueue";
import { deferred } from "../../test/utils";

vi.mock("../lib/volumio", () => ({
  getQueue: vi.fn(),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(getQueue).mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useQueue", () => {
  it("loads the queue and marks loading as finished", async () => {
    vi.mocked(getQueue).mockResolvedValue({ queue: [{ name: "One" }] });
    const { result } = renderHook(() => useQueue());
    expect(result.current.loading).toBe(true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.queue).toEqual([{ name: "One" }]);
    expect(result.current.error).toBeNull();
  });

  it("polls every five seconds", async () => {
    vi.mocked(getQueue).mockResolvedValue({ queue: [] });
    renderHook(() => useQueue());
    await act(async () => {
      await Promise.resolve();
    });
    expect(getQueue).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(getQueue).toHaveBeenCalledTimes(2);
  });

  it("exposes refresh", async () => {
    vi.mocked(getQueue).mockResolvedValue({ queue: [] });
    const { result } = renderHook(() => useQueue());
    await act(async () => {
      await Promise.resolve();
    });
    vi.mocked(getQueue).mockResolvedValue({ queue: [{ name: "Two" }] });
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.queue).toEqual([{ name: "Two" }]);
  });

  it("reports errors and tolerates an invalid payload", async () => {
    vi.mocked(getQueue).mockRejectedValueOnce(new Error("offline"));
    const first = renderHook(() => useQueue());
    await act(async () => {
      await Promise.resolve();
    });
    expect(first.result.current.error).toBeInstanceOf(Error);
    expect(first.result.current.loading).toBe(false);
    first.unmount();

    vi.mocked(getQueue).mockResolvedValueOnce({});
    const second = renderHook(() => useQueue());
    await act(async () => {
      await Promise.resolve();
    });
    expect(second.result.current.queue).toEqual([]);
  });

  it("does not update after unmount", async () => {
    const pending = deferred<{ queue?: QueueItem[] }>();
    vi.mocked(getQueue).mockReturnValue(pending.promise);
    const { unmount } = renderHook(() => useQueue());
    unmount();
    await act(async () => {
      pending.resolve({ queue: [{ name: "late" }] });
      await Promise.resolve();
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores a late error after unmount", async () => {
    const pending = deferred<{ queue?: QueueItem[] }>();
    vi.mocked(getQueue).mockReturnValue(pending.promise);
    const { unmount } = renderHook(() => useQueue());
    unmount();
    await act(async () => {
      pending.reject(new Error("late"));
      await Promise.resolve();
    });
    expect(getQueue).toHaveBeenCalledTimes(1);
  });

  it("keeps polling after a failed request", async () => {
    vi.mocked(getQueue).mockRejectedValueOnce(new Error("offline"));
    renderHook(() => useQueue());
    await act(async () => {
      await Promise.resolve();
    });
    vi.mocked(getQueue).mockResolvedValueOnce({ queue: [{ name: "Recovered" }] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(getQueue).toHaveBeenCalledTimes(2);
  });
});
