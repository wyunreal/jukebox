import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  enqueuePlaylist,
  getFavourite,
  nextPlaylistName,
  playPlaylist,
  saveQueueToPlaylist,
  setFavourite,
  type FavouriteTrack,
  type IoFactory,
  type PlaylistSocket,
} from "./playlist";
import { VOLUMIO_BASE } from "./volumio";

class FakeSocket implements PlaylistSocket {
  handlers = new Map<string, Array<(data?: unknown) => void>>();
  emitted: Array<{ event: string; data: unknown }> = [];
  disconnected = false;
  throwOnDisconnect = false;
  throwOnOn = false;
  throwOnEmit = false;

  on(event: string, handler: (data?: unknown) => void): void {
    if (this.throwOnOn) throw new Error("on failed");
    const handlers = this.handlers.get(event) ?? [];
    handlers.push(handler);
    this.handlers.set(event, handlers);
  }

  emit(event: string, data: unknown): void {
    if (this.throwOnEmit) throw new Error("emit failed");
    this.emitted.push({ event, data });
  }

  disconnect(): void {
    this.disconnected = true;
    if (this.throwOnDisconnect) throw new Error("disconnect failed");
  }

  trigger(event: string, data?: unknown): void {
    for (const handler of this.handlers.get(event) ?? []) handler(data);
  }
}

function installIo(socket: PlaylistSocket): IoFactory {
  const factory = vi.fn<IoFactory>(() => socket);
  window.io = factory;
  return factory;
}

function mockScriptLoad(action: (script: HTMLScriptElement) => void) {
  return vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
    action(node as HTMLScriptElement);
    return node;
  });
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

beforeEach(() => {
  delete window.io;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  delete window.io;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("nextPlaylistName", () => {
  it("uses the highest Playlist N suffix", () => {
    expect(nextPlaylistName([])).toBe("Playlist 1");
    expect(nextPlaylistName(["Playlist 1", "Playlist 3"])).toBe("Playlist 4");
    expect(nextPlaylistName(["Playlist", "Playlist 2", "Mix"])).toBe(
      "Playlist 3",
    );
    expect(nextPlaylistName(["Playlist abc", "Other"])).toBe("Playlist 1");
  });

  it("supports a custom prefix", () => {
    expect(nextPlaylistName(["Road 2", "Road 7"], "Road")).toBe("Road 8");
  });
});

const track: FavouriteTrack = {
  service: "mpd",
  uri: "music-library/USB/Music/Metallica/One.flac",
  title: "One",
  artist: "Metallica",
  album: "Justice",
  albumart: "/one.jpg",
};

describe("favourite helpers", () => {
  it("reads a music favourite through ui-nav, trying the mnt/ form", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ favourite: false }))
      .mockResolvedValueOnce(jsonResponse({ favourite: true }));

    await expect(getFavourite(track)).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "http://localhost:3211/favourite?service=mpd&uri=music-library%2FUSB%2FMusic%2FMetallica%2FOne.flac",
    );
    expect(String(fetchMock.mock.calls[1][0])).toContain(
      "uri=mnt%2FUSB%2FMusic%2FMetallica%2FOne.flac",
    );
  });

  it("tries the music-library/ form when the state uri starts with mnt/", async () => {
    const mounted = { ...track, uri: "mnt/USB/Music/Metallica/One.flac" };
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ favourite: false }))
      .mockResolvedValueOnce(jsonResponse({ favourite: true }));

    await expect(getFavourite(mounted)).resolves.toBe(true);
    expect(String(fetchMock.mock.calls[1][0])).toContain(
      "uri=music-library%2FUSB%2FMusic%2FMetallica%2FOne.flac",
    );
  });

  it("checks only the exact uri for webradio and unknown prefixes", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ favourite: false }));
    await expect(
      getFavourite({
        service: "webradio",
        uri: "https://radio.example/stream",
      }),
    ).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(jsonResponse({ favourite: false }));
    await expect(
      getFavourite({ service: "mpd", uri: "other/Music/One.flac" }),
    ).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns null when the favourite read fails", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, false, 503));
    await expect(getFavourite(track)).resolves.toBeNull();

    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(getFavourite(track)).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: vi.fn().mockRejectedValue(new Error("bad json")),
    } as unknown as Response);
    await expect(getFavourite(track)).resolves.toBeNull();
  });

  it("adds the track to favourites and reads back the result", async () => {
    const socket = new FakeSocket();
    installIo(socket);

    const promise = setFavourite(track, false);
    await flush();
    expect(socket.emitted).toContainEqual({
      event: "addToFavourites",
      data: track,
    });
    socket.trigger("urifavourites", null);
    socket.trigger("urifavourites", {
      service: "mpd",
      favourite: true,
    });
    socket.trigger("urifavourites", {
      service: "mpd",
      uri: "other",
      favourite: true,
    });
    socket.trigger("urifavourites", {
      service: "webradio",
      uri: track.uri,
      favourite: true,
    });
    socket.trigger("urifavourites", {
      service: "mpd",
      uri: "/mnt/USB/Music/Metallica/One.flac",
      favourite: true,
    });
    await expect(promise).resolves.toBe(true);
    socket.trigger("urifavourites", {
      service: "mpd",
      uri: track.uri,
      favourite: true,
    });
  });

  it("removes the track from favourites", async () => {
    const socket = new FakeSocket();
    installIo(socket);

    const promise = setFavourite(track, true);
    await flush();
    expect(socket.emitted).toContainEqual({
      event: "removeFromFavourites",
      data: {
        ...track,
        uri: "mnt/USB/Music/Metallica/One.flac",
      },
    });
    socket.trigger("urifavourites", {
      uri: track.uri,
      favourite: false,
    });
    await expect(promise).resolves.toBe(false);
  });

  it("keeps an already-mnt uri when removing", async () => {
    const mounted = { ...track, uri: "mnt/USB/Music/Metallica/One.flac" };
    const socket = new FakeSocket();
    installIo(socket);

    const promise = setFavourite(mounted, true);
    await flush();
    expect(socket.emitted).toContainEqual({
      event: "removeFromFavourites",
      data: mounted,
    });
    socket.trigger("urifavourites", {
      service: "mpd",
      uri: mounted.uri,
      favourite: false,
    });
    await expect(promise).resolves.toBe(false);
  });

  it("returns null when the socket client is unavailable for writes", async () => {
    delete window.io;
    mockScriptLoad((script) => script.onerror?.(new Event("error")));

    await expect(setFavourite(track, false)).resolves.toBeNull();
  });

  it("returns null when the favourite write fails or times out", async () => {
    const timeoutError = new FakeSocket();
    installIo(timeoutError);
    const first = setFavourite(track, false);
    await flush();
    timeoutError.trigger("connect_timeout");
    await expect(first).resolves.toBeNull();

    vi.useFakeTimers();
    const timeout = new FakeSocket();
    installIo(timeout);
    const second = setFavourite(track, false);
    await vi.advanceTimersByTimeAsync(5000);
    await expect(second).resolves.toBeNull();

    const broken = new FakeSocket();
    broken.throwOnEmit = true;
    installIo(broken);
    await expect(setFavourite(track, false)).resolves.toBeNull();
  });
});

describe("playlist commands", () => {
  it("plays a playlist", async () => {
    const socket = new FakeSocket();
    installIo(socket);

    const promise = playPlaylist("Playlist 1");
    await flush();
    expect(socket.emitted).toContainEqual({
      event: "playPlaylist",
      data: { name: "Playlist 1" },
    });
    socket.trigger("pushPlayPlaylist");
    await expect(promise).resolves.toBe(true);
    socket.trigger("pushPlayPlaylist");
    expect(socket.disconnected).toBe(true);
  });

  it("enqueues a playlist", async () => {
    const socket = new FakeSocket();
    installIo(socket);

    const promise = enqueuePlaylist("Playlist 2");
    await flush();
    expect(socket.emitted).toContainEqual({
      event: "enqueue",
      data: { name: "Playlist 2" },
    });
    socket.trigger("pushEnqueue");
    await expect(promise).resolves.toBe(true);
  });

  it("returns false on playlist socket errors", async () => {
    const failed = new FakeSocket();
    installIo(failed);
    const first = playPlaylist("Playlist 1");
    await flush();
    failed.trigger("connect_error");
    await expect(first).resolves.toBe(false);

    const timeoutError = new FakeSocket();
    installIo(timeoutError);
    const second = enqueuePlaylist("Playlist 2");
    await flush();
    timeoutError.trigger("connect_timeout");
    await expect(second).resolves.toBe(false);
  });

  it("times out and handles socket handler failures", async () => {
    vi.useFakeTimers();
    const timeout = new FakeSocket();
    installIo(timeout);
    const promise = playPlaylist("Playlist 1");
    await vi.advanceTimersByTimeAsync(5000);
    await expect(promise).resolves.toBe(false);

    vi.useRealTimers();
    const broken = new FakeSocket();
    broken.throwOnOn = true;
    installIo(broken);
    await expect(enqueuePlaylist("Playlist 2")).resolves.toBe(false);
  });

  it("returns false when the socket client is unavailable", async () => {
    delete window.io;
    mockScriptLoad((script) => script.onerror?.(new Event("error")));
    await expect(playPlaylist("Playlist 1")).resolves.toBe(false);
  });
});

describe("saveQueueToPlaylist", () => {
  it("emits the queue save event and resolves on completion", async () => {
    const socket = new FakeSocket();
    const factory = installIo(socket);

    const promise = saveQueueToPlaylist("Playlist 3");
    await flush();

    expect(factory).toHaveBeenCalledWith(
      VOLUMIO_BASE,
      expect.objectContaining({ forceNew: true, reconnection: false }),
    );
    expect(socket.emitted).toEqual([
      { event: "saveQueueToPlaylist", data: { name: "Playlist 3" } },
    ]);

    socket.trigger("pushSaveQueueToPlaylist");
    await expect(promise).resolves.toBe(true);
    expect(socket.disconnected).toBe(true);
  });

  it("resolves false on socket errors", async () => {
    const socket = new FakeSocket();
    installIo(socket);
    const promise = saveQueueToPlaylist("Playlist 1");
    await flush();
    socket.trigger("connect_error");
    await expect(promise).resolves.toBe(false);
    socket.trigger("pushSaveQueueToPlaylist");

    const timeout = new FakeSocket();
    installIo(timeout);
    const second = saveQueueToPlaylist("Playlist 2");
    await flush();
    timeout.trigger("connect_timeout");
    await expect(second).resolves.toBe(false);
  });

  it("gives up after the save timeout", async () => {
    vi.useFakeTimers();
    const socket = new FakeSocket();
    installIo(socket);

    const promise = saveQueueToPlaylist("Playlist 9");
    await vi.advanceTimersByTimeAsync(5000);
    await expect(promise).resolves.toBe(false);
    expect(socket.disconnected).toBe(true);
  });

  it("returns false when the socket handlers throw", async () => {
    const socket = new FakeSocket();
    socket.throwOnOn = true;
    installIo(socket);
    await expect(saveQueueToPlaylist("Playlist 1")).resolves.toBe(false);
  });

  it("handles a factory that throws and a disconnect that throws", async () => {
    window.io = vi.fn<IoFactory>(() => {
      throw new Error("no socket");
    });
    await expect(saveQueueToPlaylist("Playlist 1")).resolves.toBe(false);

    const socket = new FakeSocket();
    socket.throwOnDisconnect = true;
    installIo(socket);
    const promise = saveQueueToPlaylist("Playlist 2");
    await flush();
    socket.trigger("pushSaveQueueToPlaylist");
    await expect(promise).resolves.toBe(true);
  });

  it("loads the socket.io client served by Volumio", async () => {
    const socket = new FakeSocket();
    const factory = vi.fn<IoFactory>(() => socket);
    const append = mockScriptLoad((script) => {
      window.io = factory;
      script.onload?.(new Event("load"));
    });

    const promise = saveQueueToPlaylist("Playlist 4");
    await flush();
    expect(append).toHaveBeenCalled();
    const script = append.mock.calls[0][0] as HTMLScriptElement;
    expect(script.src).toBe(`${VOLUMIO_BASE}/socket.io/socket.io.js`);
    expect(script.async).toBe(true);

    socket.trigger("pushSaveQueueToPlaylist");
    await expect(promise).resolves.toBe(true);
  });

  it("fails when the client script cannot load or does not define io", async () => {
    mockScriptLoad((script) => script.onerror?.(new Event("error")));
    await expect(saveQueueToPlaylist("Playlist 1")).resolves.toBe(false);

    vi.restoreAllMocks();
    mockScriptLoad((script) => script.onload?.(new Event("load")));
    await expect(saveQueueToPlaylist("Playlist 2")).resolves.toBe(false);
  });
});
