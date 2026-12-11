import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getBrowse } from "../lib/volumio";
import type { BrowseResponse } from "../lib/types";
import { useBrowse } from "./useBrowse";
import { deferred } from "../../test/utils";

vi.mock("../lib/volumio", () => ({
  getBrowse: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(getBrowse).mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

describe("useBrowse", () => {
  it("flattens all navigation lists and clears loading", async () => {
    vi.mocked(getBrowse).mockResolvedValue({
      navigation: {
        lists: [{ items: [{ title: "A" }] }, { items: [{ title: "B" }] }, {}],
      },
    });
    const { result } = renderHook(() => useBrowse("albums://"));
    expect(result.current.loading).toBe(true);
    await flush();
    expect(getBrowse).toHaveBeenCalledWith("albums://");
    expect(result.current.items).toEqual([{ title: "A" }, { title: "B" }]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("returns an empty list for a malformed response", async () => {
    vi.mocked(getBrowse).mockResolvedValue({ navigation: {} });
    const { result } = renderHook(() => useBrowse("albums://"));
    await flush();
    expect(result.current.items).toEqual([]);

    vi.mocked(getBrowse).mockResolvedValue({});
    const second = renderHook(() => useBrowse("albums://"));
    await flush();
    expect(second.result.current.items).toEqual([]);
  });

  it("reports errors", async () => {
    vi.mocked(getBrowse).mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useBrowse("albums://"));
    await flush();
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.loading).toBe(false);
  });

  it("refetches when the URI changes and clears the old list", async () => {
    vi.mocked(getBrowse)
      .mockResolvedValueOnce({ navigation: { lists: [{ items: [{ title: "A" }] }] } })
      .mockResolvedValueOnce({ navigation: { lists: [{ items: [{ title: "B" }] }] } });
    const { result, rerender } = renderHook(({ uri }) => useBrowse(uri), {
      initialProps: { uri: "albums://" },
    });
    await flush();
    rerender({ uri: "artists://Metallica" });
    expect(result.current.loading).toBe(true);
    expect(result.current.items).toEqual([]);
    await flush();
    expect(result.current.items).toEqual([{ title: "B" }]);
    expect(getBrowse).toHaveBeenLastCalledWith("artists://Metallica");
  });

  it("ignores a late error after unmount", async () => {
    const pending = deferred<BrowseResponse>();
    vi.mocked(getBrowse).mockReturnValue(pending.promise);
    const { unmount } = renderHook(() => useBrowse("albums://"));
    unmount();
    await act(async () => {
      pending.reject(new Error("late"));
      await Promise.resolve();
    });
    expect(getBrowse).toHaveBeenCalledTimes(1);
  });

  it("does not update after unmount", async () => {
    const pending = deferred<BrowseResponse>();
    vi.mocked(getBrowse).mockReturnValue(pending.promise);
    const { unmount } = renderHook(() => useBrowse("albums://"));
    unmount();
    await act(async () => {
      pending.resolve({ navigation: { lists: [{ items: [{ title: "late" }] }] } });
      await Promise.resolve();
    });
    expect(getBrowse).toHaveBeenCalledTimes(1);
  });
});
