import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveQueueToPlaylist } from "../lib/playlist";
import { getPlaylists } from "../lib/volumio";
import { usePlaylistSave } from "./usePlaylistSave";
import { deferred } from "../../test/utils";

vi.mock("../lib/playlist", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/playlist")>();
  return { ...actual, saveQueueToPlaylist: vi.fn() };
});

vi.mock("../lib/volumio", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/volumio")>();
  return { ...actual, getPlaylists: vi.fn() };
});

beforeEach(() => {
  vi.mocked(getPlaylists).mockReset();
  vi.mocked(saveQueueToPlaylist).mockReset();
  vi.mocked(getPlaylists).mockResolvedValue([]);
  vi.mocked(saveQueueToPlaylist).mockResolvedValue(true);
  vi.useRealTimers();
});

describe("usePlaylistSave", () => {
  it("saves the queue with the next playlist name and reports success", async () => {
    vi.mocked(getPlaylists).mockResolvedValue(["Playlist 1", "Playlist 3"]);
    const { result } = renderHook(() => usePlaylistSave());

    await act(async () => {
      await result.current.save();
    });

    expect(getPlaylists).toHaveBeenCalledTimes(1);
    expect(saveQueueToPlaylist).toHaveBeenCalledWith("Playlist 4");
    expect(result.current.toast).toEqual({
      kind: "success",
      name: "Playlist 4",
    });
  });

  it("reports a save failure", async () => {
    vi.mocked(saveQueueToPlaylist).mockResolvedValue(false);
    const { result } = renderHook(() => usePlaylistSave());

    await act(async () => {
      await result.current.save();
    });

    expect(result.current.toast).toEqual({
      kind: "error",
      message: "No se pudo guardar la playlist",
    });
  });

  it("reports a failure when the playlist list cannot be read", async () => {
    vi.mocked(getPlaylists).mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => usePlaylistSave());

    await act(async () => {
      await result.current.save();
    });

    expect(saveQueueToPlaylist).not.toHaveBeenCalled();
    expect(result.current.toast).toMatchObject({ kind: "error" });
  });

  it("clears the toast after four seconds and on unmount", async () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => usePlaylistSave());

    await act(async () => {
      await result.current.save();
    });
    expect(result.current.toast).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(result.current.toast).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.toast).toBeNull();

    await act(async () => {
      await result.current.save();
    });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores a second save while the first is still running", async () => {
    const pending = deferred<boolean>();
    vi.mocked(saveQueueToPlaylist).mockReturnValue(pending.promise);
    const { result } = renderHook(() => usePlaylistSave());

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.save();
    });
    await act(async () => {
      await result.current.save();
    });
    expect(getPlaylists).toHaveBeenCalledTimes(1);
    expect(saveQueueToPlaylist).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(true);
      await first;
    });
    expect(result.current.toast).toMatchObject({ kind: "success" });
  });
});
