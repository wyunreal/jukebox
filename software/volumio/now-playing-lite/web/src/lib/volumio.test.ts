import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  VOLUMIO_BASE,
  albumArtUrl,
  artistArtUrl,
  addToQueue,
  getBrowse,
  getPlaylists,
  getQueue,
  getState,
  replaceAndPlay,
  sendCommand,
} from "./volumio";

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState({}, "", "/");
  vi.resetModules();
});

describe("VOLUMIO_BASE", () => {
  it("uses localhost:3000 by default", () => {
    expect(VOLUMIO_BASE).toMatch(/^https?:\/\/localhost:3000$/);
  });

  it("uses the volumio query override without trailing slashes", async () => {
    vi.resetModules();
    window.history.replaceState({}, "", "/?volumio=http://jukebox.local:4000///");
    const module = await import("./volumio");
    expect(module.VOLUMIO_BASE).toBe("http://jukebox.local:4000");
  });
});

describe("getState / getQueue", () => {
  it("requests state and queue as JSON", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ status: "play" }))
      .mockResolvedValueOnce(jsonResponse({ queue: [1, 2] }));

    await expect(getState()).resolves.toEqual({ status: "play" });
    await expect(getQueue()).resolves.toEqual({ queue: [1, 2] });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `${VOLUMIO_BASE}/api/v1/getState`,
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${VOLUMIO_BASE}/api/v1/getQueue`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("throws on a non-OK response", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, false, 503));
    await expect(getState()).rejects.toThrow("Volumio HTTP 503");
  });

  it("aborts after the request timeout", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const promise = getState();
    const assertion = expect(promise).rejects.toThrow("aborted");
    await vi.advanceTimersByTimeAsync(3000);
    await assertion;
  });
});

describe("getBrowse", () => {
  it("URL-encodes the library URI and uses the longer timeout", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ navigation: { lists: [] } }));
    await expect(getBrowse("artists://Metallica")).resolves.toEqual({
      navigation: { lists: [] },
    });
    const url = fetchMock.mock.calls[0][0];
    expect(url).toBe(
      `${VOLUMIO_BASE}/api/v1/browse?uri=artists%3A%2F%2FMetallica`,
    );
  });
});

describe("getPlaylists", () => {
  it("returns only string playlist names", async () => {
    fetchMock.mockResolvedValue(jsonResponse(["Playlist 1", 4, null, "Mix"]));
    await expect(getPlaylists()).resolves.toEqual(["Playlist 1", "Mix"]);
    expect(fetchMock).toHaveBeenCalledWith(
      `${VOLUMIO_BASE}/api/v1/listplaylists`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("returns an empty list for an unexpected payload", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ playlists: [] }));
    await expect(getPlaylists()).resolves.toEqual([]);
  });
});

describe("replaceAndPlay", () => {
  it("posts the album URI as JSON", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ response: "success" }));
    await expect(replaceAndPlay("albums://Metallica/Reload")).resolves.toEqual({
      response: "success",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `${VOLUMIO_BASE}/api/v1/replaceAndPlay`,
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Accept: "application/json",
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          uri: "albums://Metallica/Reload",
          service: "mpd",
        }),
      }),
    );
  });

  it("accepts a custom service", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ response: "success" }));
    await replaceAndPlay("uri", "other");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      uri: "uri",
      service: "other",
    });
  });

  it("posts station metadata for web radios", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ response: "success" }));
    await replaceAndPlay("http://radio.example/1", "webradio", {
      title: "Radio Uno",
      albumart: "/one.jpg",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      uri: "http://radio.example/1",
      service: "webradio",
      title: "Radio Uno",
      albumart: "/one.jpg",
    });
  });

  it("returns null for a non-OK response", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, false, 500));
    await expect(replaceAndPlay("uri")).resolves.toBeNull();
  });

  it("returns null when fetch fails", async () => {
    fetchMock.mockRejectedValue(new Error("network"));
    await expect(replaceAndPlay("uri")).resolves.toBeNull();
  });

  it("returns null when the response body is not JSON", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(new Error("bad json")),
    } as unknown as Response);
    await expect(replaceAndPlay("uri")).resolves.toBeNull();
  });

  it("aborts after the request timeout", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const promise = replaceAndPlay("uri");
    const assertion = expect(promise).resolves.toBeNull();
    await vi.advanceTimersByTimeAsync(8000);
    await assertion;
  });
});

describe("addToQueue", () => {
  it("posts the album URI as JSON", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ response: "success" }));
    await expect(addToQueue("albums://Metallica/Load")).resolves.toEqual({
      response: "success",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `${VOLUMIO_BASE}/api/v1/addToQueue`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ uri: "albums://Metallica/Load", service: "mpd" }),
      }),
    );
  });

  it("accepts a custom service", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ response: "success" }));
    await addToQueue("uri", "other");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      uri: "uri",
      service: "other",
    });
  });

  it("posts station metadata for web radios", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ response: "success" }));
    await addToQueue("http://radio.example/1", "webradio", {
      title: "Radio Uno",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      uri: "http://radio.example/1",
      service: "webradio",
      title: "Radio Uno",
    });
  });

  it("returns null for a non-OK response", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, false, 500));
    await expect(addToQueue("uri")).resolves.toBeNull();
  });

  it("returns null when fetch fails", async () => {
    fetchMock.mockRejectedValue(new Error("network"));
    await expect(addToQueue("uri")).resolves.toBeNull();
  });

  it("returns null when the response body is not JSON", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(new Error("bad json")),
    } as unknown as Response);
    await expect(addToQueue("uri")).resolves.toBeNull();
  });

  it("aborts after the request timeout", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const promise = addToQueue("uri");
    const assertion = expect(promise).resolves.toBeNull();
    await vi.advanceTimersByTimeAsync(8000);
    await assertion;
  });
});

describe("sendCommand", () => {
  it("builds the command query", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ response: "ok" }));
    await sendCommand("seek", { position: 42 });
    expect(fetchMock).toHaveBeenCalledWith(
      `${VOLUMIO_BASE}/api/v1/commands/?cmd=seek&position=42`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("returns null when the request fails", async () => {
    fetchMock.mockRejectedValue(new Error("network"));
    await expect(sendCommand("toggle")).resolves.toBeNull();
  });
});

describe("artwork URLs", () => {
  it("handles empty, absolute and relative album art", () => {
    expect(albumArtUrl("")).toBe("");
    expect(albumArtUrl("https://example.test/a.jpg")).toBe("https://example.test/a.jpg");
    expect(albumArtUrl("/albumart?x=1")).toBe(`${VOLUMIO_BASE}/albumart?x=1`);
    expect(albumArtUrl("albumart?x=1")).toBe(`${VOLUMIO_BASE}/albumart?x=1`);
  });

  it("builds the artist art URL", () => {
    expect(artistArtUrl("")).toBe("");
    expect(artistArtUrl("Lou Reed & Metallica")).toBe(
      `${VOLUMIO_BASE}/albumart?web=Lou%20Reed%20%26%20Metallica//extralarge&icon=users`,
    );
  });
});
