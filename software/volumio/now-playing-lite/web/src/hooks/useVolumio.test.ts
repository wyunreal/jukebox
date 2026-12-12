import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enqueuePlaylist, playPlaylist } from "../lib/playlist";
import { addToQueue, getState, replaceAndPlay, sendCommand } from "../lib/volumio";
import type { VolumioState } from "../lib/types";
import { useVolumio } from "./useVolumio";
import { deferred } from "../../test/utils";

vi.mock("../lib/volumio", () => ({
  addToQueue: vi.fn(),
  getState: vi.fn(),
  replaceAndPlay: vi.fn(),
  sendCommand: vi.fn(),
}));
vi.mock("../lib/playlist", () => ({
  enqueuePlaylist: vi.fn(),
  playPlaylist: vi.fn(),
}));

const initialState = {
  status: "play",
  position: 1,
  seek: 5000,
  duration: 100,
  volume: "40",
  mute: false,
  uri: "a",
  title: "A",
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(getState).mockReset();
  vi.mocked(sendCommand).mockReset();
  vi.mocked(replaceAndPlay).mockReset();
  vi.mocked(addToQueue).mockReset();
  vi.mocked(playPlaylist).mockReset();
  vi.mocked(enqueuePlaylist).mockReset();
  vi.mocked(sendCommand).mockResolvedValue({} as Response);
  vi.mocked(replaceAndPlay).mockResolvedValue({ response: "success" });
  vi.mocked(playPlaylist).mockResolvedValue(true);
  vi.mocked(enqueuePlaylist).mockResolvedValue(true);
});

afterEach(() => {
  vi.useRealTimers();
});

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

async function renderLoaded() {
  vi.mocked(getState).mockResolvedValue(initialState);
  const rendered = renderHook(() => useVolumio());
  await flush();
  return rendered;
}

describe("useVolumio", () => {
  it("loads state and clears the error flag", async () => {
    vi.mocked(getState)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(initialState);
    const { result } = renderHook(() => useVolumio());
    await flush();
    expect(result.current.error).toBeInstanceOf(Error);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(result.current.state).toEqual(initialState);
    expect(result.current.error).toBeNull();
  });

  it("polls every second and refreshes manually", async () => {
    await renderLoaded();
    expect(getState).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(getState).toHaveBeenCalledTimes(2);

    const { result } = renderHook(() => useVolumio());
    await flush();
    await act(async () => {
      await result.current.refresh();
    });
  });

  it("does not update after unmount", async () => {
    const pending = deferred<VolumioState>();
    vi.mocked(getState).mockReturnValue(pending.promise);
    const { unmount } = renderHook(() => useVolumio());
    unmount();
    await act(async () => {
      pending.resolve(initialState);
      await Promise.resolve();
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores a late poll error after unmount", async () => {
    const pending = deferred<VolumioState>();
    vi.mocked(getState).mockReturnValue(pending.promise);
    const { unmount } = renderHook(() => useVolumio());
    unmount();
    await act(async () => {
      pending.reject(new Error("late"));
      await Promise.resolve();
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("toggles playback optimistically and reports failed commands", async () => {
    const { result } = await renderLoaded();
    await act(async () => {
      await result.current.actions.toggle();
    });
    expect(sendCommand).toHaveBeenCalledWith("toggle", {});
    expect(result.current.state!.status).toBe("pause");

    await act(async () => {
      await result.current.actions.toggle();
    });
    expect(result.current.state!.status).toBe("play");

    vi.mocked(sendCommand).mockResolvedValueOnce(null);
    await act(async () => {
      await result.current.actions.next();
    });
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it("supports next, previous, playAt, seek, volume and mute", async () => {
    const { result } = await renderLoaded();

    await act(async () => {
      await result.current.actions.next();
      await result.current.actions.prev();
    });
    expect(sendCommand).toHaveBeenCalledWith("next", {});
    expect(sendCommand).toHaveBeenCalledWith("prev", {});

    await act(async () => {
      await result.current.actions.playAt(4);
    });
    expect(sendCommand).toHaveBeenLastCalledWith("play", { N: 4 });
    expect(result.current.state!.position).toBe(4);
    expect(result.current.state!.status).toBe("play");

    await act(async () => {
      await result.current.actions.seek(12.6);
    });
    expect(sendCommand).toHaveBeenLastCalledWith("seek", { position: 13 });
    expect(result.current.state!.seek).toBe(13000);

    await act(async () => {
      await result.current.actions.seek(-4);
    });
    expect(sendCommand).toHaveBeenLastCalledWith("seek", { position: 0 });

    await act(async () => {
      await result.current.actions.setVolume(150);
    });
    expect(sendCommand).toHaveBeenLastCalledWith("volume", { volume: 100 });
    expect(result.current.state!.volume).toBe("100");

    await act(async () => {
      await result.current.actions.setVolume(-10);
    });
    expect(sendCommand).toHaveBeenLastCalledWith("volume", { volume: 0 });

    await act(async () => {
      await result.current.actions.toggleMute();
    });
    expect(sendCommand).toHaveBeenLastCalledWith("volume", { volume: "mute" });
    expect(result.current.state!.mute).toBe(true);

    await act(async () => {
      await result.current.actions.toggleMute();
    });
    expect(sendCommand).toHaveBeenLastCalledWith("volume", { volume: "unmute" });
    expect(result.current.state!.mute).toBe(false);
  });

  it("toggles shuffle and repeat explicitly and optimistically", async () => {
    const { result } = await renderLoaded();

    await act(async () => {
      await result.current.actions.toggleShuffle();
    });
    expect(sendCommand).toHaveBeenLastCalledWith("random", { value: "true" });
    expect(result.current.state).toMatchObject({ random: true });

    await act(async () => {
      await result.current.actions.toggleShuffle();
    });
    expect(sendCommand).toHaveBeenLastCalledWith("random", { value: "false" });
    expect(result.current.state).toMatchObject({ random: false });

    await act(async () => {
      await result.current.actions.toggleRepeat();
    });
    expect(sendCommand).toHaveBeenLastCalledWith("repeat", { value: "true" });
    expect(result.current.state).toMatchObject({
      repeat: true,
      repeatSingle: false,
    });

    await act(async () => {
      await result.current.actions.toggleRepeat();
    });
    expect(sendCommand).toHaveBeenLastCalledWith("repeat", { value: "false" });
    expect(result.current.state).toMatchObject({
      repeat: false,
      repeatSingle: false,
    });
  });

  it("starts an album and resets the playback position", async () => {
    const { result } = await renderLoaded();
    let success = false;
    await act(async () => {
      success = await result.current.actions.playAlbum("albums://Metallica/Reload");
    });
    expect(success).toBe(true);
    expect(replaceAndPlay).toHaveBeenCalledWith("albums://Metallica/Reload");
    expect(result.current.state).toMatchObject({
      position: 0,
      seek: 0,
      status: "play",
    });
    expect(result.current.error).toBeNull();
  });

  it("plays and enqueues playlists", async () => {
    const { result } = await renderLoaded();
    let success = false;

    await act(async () => {
      success = await result.current.actions.playPlaylist("Playlist 1");
    });
    expect(success).toBe(true);
    expect(playPlaylist).toHaveBeenCalledWith("Playlist 1");
    expect(result.current.state).toMatchObject({
      position: 0,
      seek: 0,
      status: "play",
    });
    expect(result.current.error).toBeNull();

    await act(async () => {
      success = await result.current.actions.addPlaylist("Playlist 2");
    });
    expect(success).toBe(true);
    expect(enqueuePlaylist).toHaveBeenCalledWith("Playlist 2");
    expect(result.current.error).toBeNull();
  });

  it("reports playlist command failures", async () => {
    const { result } = await renderLoaded();
    vi.mocked(playPlaylist).mockResolvedValueOnce(false);
    let success = true;
    await act(async () => {
      success = await result.current.actions.playPlaylist("Playlist 1");
    });
    expect(success).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);

    vi.mocked(enqueuePlaylist).mockResolvedValueOnce(false);
    await act(async () => {
      success = await result.current.actions.addPlaylist("Playlist 2");
    });
    expect(success).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it("adds an album to the queue without replacing playback", async () => {
    const { result } = await renderLoaded();
    vi.mocked(addToQueue).mockResolvedValue({ response: "success" });
    let success = false;
    await act(async () => {
      success = await result.current.actions.addAlbum("albums://Metallica/Load");
    });
    expect(success).toBe(true);
    expect(addToQueue).toHaveBeenCalledWith("albums://Metallica/Load");
    expect(result.current.state).toEqual(initialState);
    expect(result.current.error).toBeNull();
  });

  it("reports album add failures", async () => {
    const { result } = await renderLoaded();
    vi.mocked(addToQueue).mockResolvedValueOnce(null);
    let success = true;
    await act(async () => {
      success = await result.current.actions.addAlbum("first");
    });
    expect(success).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);

    vi.mocked(addToQueue).mockResolvedValueOnce({ response: "error" });
    await act(async () => {
      success = await result.current.actions.addAlbum("second");
    });
    expect(success).toBe(false);
  });

  it("starts and enqueues web radios with the webradio service", async () => {
    const { result } = await renderLoaded();
    vi.mocked(addToQueue).mockResolvedValue({ response: "success" });
    let success = false;
    const station = {
      title: "Radio 1",
      uri: "http://radio/1",
      albumart: "/radio1.jpg",
    };
    await act(async () => {
      success = await result.current.actions.playRadio(station);
    });
    expect(success).toBe(true);
    expect(replaceAndPlay).toHaveBeenCalledWith("http://radio/1", "webradio", {
      title: "Radio 1",
      albumart: "/radio1.jpg",
    });
    expect(result.current.state).toMatchObject({
      position: 0,
      seek: 0,
      status: "play",
    });
    expect(result.current.error).toBeNull();

    const second = { title: "Radio 2", uri: "http://radio/2" };
    await act(async () => {
      success = await result.current.actions.addRadio(second);
    });
    expect(success).toBe(true);
    expect(addToQueue).toHaveBeenCalledWith("http://radio/2", "webradio", {
      title: "Radio 2",
      albumart: undefined,
    });
    expect(result.current.error).toBeNull();
  });

  it("reports radio command failures", async () => {
    const { result } = await renderLoaded();
    const first = { title: "Radio 1", uri: "http://radio/1" };
    const second = { title: "Radio 2", uri: "http://radio/2" };
    const third = { title: "Radio 3", uri: "http://radio/3" };
    const fourth = { title: "Radio 4", uri: "http://radio/4" };
    let success = true;

    vi.mocked(replaceAndPlay).mockResolvedValueOnce(null);
    await act(async () => {
      success = await result.current.actions.playRadio(first);
    });
    expect(success).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);

    vi.mocked(replaceAndPlay).mockResolvedValueOnce({ response: "error" });
    await act(async () => {
      success = await result.current.actions.playRadio(second);
    });
    expect(success).toBe(false);

    vi.mocked(addToQueue).mockResolvedValueOnce(null);
    await act(async () => {
      success = await result.current.actions.addRadio(third);
    });
    expect(success).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);

    vi.mocked(addToQueue).mockResolvedValueOnce({ response: "error" });
    await act(async () => {
      success = await result.current.actions.addRadio(fourth);
    });
    expect(success).toBe(false);
  });

  it("can start a radio before the first state arrives", async () => {
    vi.mocked(getState).mockReturnValue(new Promise<VolumioState>(() => {}));
    vi.mocked(replaceAndPlay).mockResolvedValue({ response: "success" });
    const { result } = renderHook(() => useVolumio());
    let success = false;
    await act(async () => {
      success = await result.current.actions.playRadio({
        title: "Radio 1",
        uri: "http://radio/1",
      });
    });
    expect(success).toBe(true);
    expect(result.current.state).toBeNull();
  });

  it("clears the queue and stops the playback state", async () => {
    const { result } = await renderLoaded();
    await act(async () => {
      await result.current.actions.clearQueue();
    });
    expect(sendCommand).toHaveBeenLastCalledWith("clearQueue", {});
    expect(result.current.state).toMatchObject({
      status: "stop",
      position: 0,
      seek: 0,
    });
  });

  it("reports album start failures", async () => {
    const { result } = await renderLoaded();
    vi.mocked(replaceAndPlay).mockResolvedValueOnce(null);
    let success = false;
    await act(async () => {
      success = await result.current.actions.playAlbum("first");
    });
    expect(success).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);

    vi.mocked(replaceAndPlay).mockResolvedValueOnce({ response: "error" });
    await act(async () => {
      success = await result.current.actions.playAlbum("second");
    });
    expect(success).toBe(false);
  });

  it("can start a playlist before the first state arrives", async () => {
    vi.mocked(getState).mockReturnValue(new Promise<VolumioState>(() => {}));
    vi.mocked(playPlaylist).mockResolvedValue(true);
    const { result } = renderHook(() => useVolumio());
    let success = false;
    await act(async () => {
      success = await result.current.actions.playPlaylist("Playlist 1");
    });
    expect(success).toBe(true);
    expect(result.current.state).toBeNull();
  });

  it("can start an album before the first state arrives", async () => {
    vi.mocked(getState).mockReturnValue(new Promise<VolumioState>(() => {}));
    vi.mocked(replaceAndPlay).mockResolvedValue({ response: "success" });
    const { result } = renderHook(() => useVolumio());
    let success = false;
    await act(async () => {
      success = await result.current.actions.playAlbum("albums://x");
    });
    expect(success).toBe(true);
    expect(result.current.state).toBeNull();
  });

  it("can run optimistic actions before the first state arrives", async () => {
    vi.mocked(getState).mockReturnValue(new Promise<VolumioState>(() => {}));
    const { result } = renderHook(() => useVolumio());
    await act(async () => {
      await result.current.actions.toggle();
    });
    expect(result.current.state).toBeNull();
  });
});
