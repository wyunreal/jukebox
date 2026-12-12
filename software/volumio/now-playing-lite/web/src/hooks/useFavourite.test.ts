import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getFavourite, setFavourite } from "../lib/playlist";
import type { VolumioState } from "../lib/types";
import { useFavourite } from "./useFavourite";
import { deferred } from "../../test/utils";

vi.mock("../lib/playlist", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/playlist")>();
  return {
    ...actual,
    getFavourite: vi.fn(),
    setFavourite: vi.fn(),
  };
});

const trackState: VolumioState = {
  service: "mpd",
  uri: "music-library/USB/Music/Metallica/One.flac",
  title: "One",
  artist: "Metallica",
  album: "Justice",
  albumart: "/one.jpg",
};

const expectedTrack = {
  service: "mpd",
  uri: "music-library/USB/Music/Metallica/One.flac",
  title: "One",
  artist: "Metallica",
  album: "Justice",
  albumart: "/one.jpg",
};

beforeEach(() => {
  vi.mocked(getFavourite).mockReset();
  vi.mocked(setFavourite).mockReset();
  vi.mocked(getFavourite).mockResolvedValue(false);
  vi.mocked(setFavourite).mockResolvedValue(true);
});

describe("useFavourite", () => {
  it("reads whether the current track is a favourite", async () => {
    vi.mocked(getFavourite).mockResolvedValue(true);
    const { result } = renderHook(() => useFavourite(trackState));

    await waitFor(() => expect(result.current.favourite).toBe(true));
    expect(getFavourite).toHaveBeenCalledWith(expectedTrack);
    expect(result.current.busy).toBe(false);
  });

  it("uses the station name for webradio favourites", async () => {
    renderHook(() =>
      useFavourite({
        service: "webradio",
        uri: "https://radio.example/stream",
        title: "Song title",
        artist: "Radio station",
      }),
    );

    await waitFor(() =>
      expect(getFavourite).toHaveBeenCalledWith(
        expect.objectContaining({
          service: "webradio",
          uri: "https://radio.example/stream",
          title: "Radio station",
        }),
      ),
    );
  });

  it("falls back to the title when a radio has no artist", async () => {
    renderHook(() =>
      useFavourite({
        service: "webradio",
        uri: "https://radio.example/stream",
        title: "Radio station",
      }),
    );

    await waitFor(() =>
      expect(getFavourite).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Radio station" }),
      ),
    );
  });

  it("clears the heart without querying when there is no track", () => {
    const { result } = renderHook(() => useFavourite(null));
    expect(result.current.favourite).toBe(false);
    expect(getFavourite).not.toHaveBeenCalled();
  });

  it("does nothing when toggled without a track", async () => {
    vi.mocked(getFavourite).mockResolvedValue(false);
    const { result } = renderHook(() => useFavourite(null));

    await act(async () => {
      await result.current.toggle();
    });
    expect(getFavourite).not.toHaveBeenCalled();
    expect(setFavourite).not.toHaveBeenCalled();
  });

  it("leaves the heart off when the initial read is unknown", async () => {
    vi.mocked(getFavourite).mockResolvedValue(null);
    const { result } = renderHook(() => useFavourite(trackState));

    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));
    expect(result.current.favourite).toBe(false);
  });

  it("ignores a stale initial read for a previous track", async () => {
    const stale = deferred<boolean | null>();
    vi.mocked(getFavourite)
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce(true);

    const { result, rerender } = renderHook(
      ({ state }: { state: VolumioState }) => useFavourite(state),
      { initialProps: { state: trackState } },
    );
    rerender({
      state: { ...trackState, uri: "music-library/Other.flac", title: "Other" },
    });
    await waitFor(() => expect(result.current.favourite).toBe(true));

    await act(async () => {
      stale.resolve(true);
      await Promise.resolve();
    });
    expect(result.current.favourite).toBe(true);
  });

  it("ignores the initial read after unmount", async () => {
    const stale = deferred<boolean | null>();
    vi.mocked(getFavourite).mockReturnValue(stale.promise);
    const { unmount } = renderHook(() => useFavourite(trackState));
    unmount();

    await act(async () => {
      stale.resolve(true);
      await Promise.resolve();
    });
  });

  it("adds and removes the current track", async () => {
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    vi.mocked(setFavourite)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const { result } = renderHook(() => useFavourite(trackState));
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.toggle();
    });
    expect(setFavourite).toHaveBeenLastCalledWith(expectedTrack, false);
    expect(result.current.favourite).toBe(true);

    await act(async () => {
      await result.current.toggle();
    });
    expect(setFavourite).toHaveBeenLastCalledWith(expectedTrack, true);
    expect(result.current.favourite).toBe(false);
  });

  it("ignores duplicate key presses while a toggle is running", async () => {
    const pending = deferred<boolean | null>();
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false);
    vi.mocked(setFavourite).mockReturnValue(pending.promise);

    const { result } = renderHook(() => useFavourite(trackState));
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.toggle();
    });
    await waitFor(() => expect(setFavourite).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current.toggle();
    });
    expect(setFavourite).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(null);
      await first;
    });
    expect(result.current.favourite).toBe(false);
    expect(result.current.busy).toBe(false);
  });

  it("does nothing when the read before toggling fails", async () => {
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(null);

    const { result } = renderHook(() => useFavourite(trackState));
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.toggle();
    });
    expect(setFavourite).not.toHaveBeenCalled();
    expect(result.current.favourite).toBe(false);
    expect(result.current.busy).toBe(false);
  });

  it("reverts the heart when the command throws", async () => {
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error("offline"));

    const { result } = renderHook(() => useFavourite(trackState));
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.toggle();
    });
    expect(setFavourite).not.toHaveBeenCalled();
    expect(result.current.favourite).toBe(false);
    expect(result.current.busy).toBe(false);
  });

  it("keeps the command result when the read-back fails", async () => {
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(null);
    vi.mocked(setFavourite).mockResolvedValue(true);

    const { result } = renderHook(() => useFavourite(trackState));
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.toggle();
    });
    expect(result.current.favourite).toBe(true);
  });

  it("keeps the previous state when command and read-back both fail", async () => {
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(null);
    vi.mocked(setFavourite).mockResolvedValue(null);

    const { result } = renderHook(() => useFavourite(trackState));
    await waitFor(() => expect(result.current.favourite).toBe(true));

    await act(async () => {
      await result.current.toggle();
    });
    expect(setFavourite).toHaveBeenCalledWith(expectedTrack, true);
    expect(result.current.favourite).toBe(true);
  });

  it("ignores a pre-toggle read that finishes after unmount", async () => {
    const stale = deferred<boolean | null>();
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockReturnValueOnce(stale.promise);

    const { result, unmount } = renderHook(() => useFavourite(trackState));
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    let toggle: Promise<void> = Promise.resolve();
    act(() => {
      toggle = result.current.toggle();
    });
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(2));

    unmount();
    await act(async () => {
      stale.resolve(true);
      await toggle;
    });
  });

  it("ignores a pre-toggle read for a previous track", async () => {
    const stale = deferred<boolean | null>();
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce(true);

    const { result, rerender } = renderHook(
      ({ state }: { state: VolumioState }) => useFavourite(state),
      { initialProps: { state: trackState } },
    );
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    let toggle: Promise<void> = Promise.resolve();
    act(() => {
      toggle = result.current.toggle();
    });
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(2));

    rerender({
      state: { ...trackState, uri: "music-library/Other.flac", title: "Other" },
    });
    await waitFor(() => expect(result.current.favourite).toBe(true));

    await act(async () => {
      stale.resolve(false);
      await toggle;
    });
    expect(result.current.favourite).toBe(true);
    expect(setFavourite).not.toHaveBeenCalled();
  });

  it("ignores a read-back that finishes after the track changed", async () => {
    const stale = deferred<boolean | null>();
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce(true);
    vi.mocked(setFavourite).mockResolvedValue(true);

    const { result, rerender } = renderHook(
      ({ state }: { state: VolumioState }) => useFavourite(state),
      { initialProps: { state: trackState } },
    );
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    let toggle: Promise<void> = Promise.resolve();
    act(() => {
      toggle = result.current.toggle();
    });
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(3));

    rerender({
      state: { ...trackState, uri: "music-library/Other.flac", title: "Other" },
    });
    await waitFor(() => expect(result.current.favourite).toBe(true));

    await act(async () => {
      stale.resolve(true);
      await toggle;
    });
    expect(result.current.favourite).toBe(true);
  });

  it("ignores a toggle that finishes after the track changed", async () => {
    const pending = deferred<boolean | null>();
    vi.mocked(getFavourite)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    vi.mocked(setFavourite).mockReturnValue(pending.promise);

    const { result, rerender } = renderHook(
      ({ state }: { state: VolumioState }) => useFavourite(state),
      { initialProps: { state: trackState } },
    );
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    let toggle: Promise<void> = Promise.resolve();
    act(() => {
      toggle = result.current.toggle();
    });
    await waitFor(() => expect(setFavourite).toHaveBeenCalledTimes(1));

    rerender({
      state: { ...trackState, uri: "music-library/Other.flac", title: "Other" },
    });
    await waitFor(() => expect(result.current.favourite).toBe(true));

    await act(async () => {
      pending.resolve(true);
      await toggle;
    });
    expect(result.current.favourite).toBe(true);
  });

  it("stops updating after unmount", async () => {
    const pending = deferred<boolean | null>();
    vi.mocked(getFavourite).mockResolvedValue(false);
    vi.mocked(setFavourite).mockReturnValue(pending.promise);

    const { result, unmount } = renderHook(() => useFavourite(trackState));
    await waitFor(() => expect(getFavourite).toHaveBeenCalledTimes(1));

    let toggle: Promise<void> = Promise.resolve();
    act(() => {
      toggle = result.current.toggle();
    });
    await waitFor(() => expect(setFavourite).toHaveBeenCalledTimes(1));

    unmount();
    await act(async () => {
      pending.resolve(true);
      await toggle;
    });
  });
});
