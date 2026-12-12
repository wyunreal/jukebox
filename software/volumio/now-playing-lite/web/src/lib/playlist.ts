import { VOLUMIO_BASE } from "./volumio";

export interface PlaylistSocket {
  on(event: string, handler: (data?: unknown) => void): void;
  emit(event: string, data: unknown): void;
  disconnect?: () => void;
}

export type IoFactory = (
  url: string,
  options?: Record<string, unknown>,
) => PlaylistSocket;

declare global {
  interface Window {
    io?: IoFactory;
  }
}

const SAVE_TIMEOUT_MS = 5000;
const FAVOURITE_TIMEOUT_MS = 5000;
const PLAYLIST_TIMEOUT_MS = 5000;

export interface FavouriteTrack {
  service: string;
  uri: string;
  title?: string;
  artist?: string;
  album?: string;
  albumart?: string;
}

function loadSocketIo(): Promise<IoFactory> {
  if (window.io) return Promise.resolve(window.io);

  return new Promise<IoFactory>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${VOLUMIO_BASE}/socket.io/socket.io.js`;
    script.async = true;
    script.onload = () => {
      if (window.io) resolve(window.io);
      else reject(new Error("socket.io client unavailable"));
    };
    script.onerror = () => reject(new Error("cannot load socket.io client"));
    document.head.appendChild(script);
  });
}

async function openSocket(): Promise<PlaylistSocket | null> {
  try {
    const ioFactory = await loadSocketIo();
    return ioFactory(VOLUMIO_BASE, {
      timeout: 3000,
      reconnection: false,
      forceNew: true,
    });
  } catch {
    return null;
  }
}

function closeSocket(socket: PlaylistSocket | null): void {
  try {
    socket?.disconnect?.();
  } catch {
    /* best effort */
  }
}

/* Volumio only exposes saveQueueToPlaylist over its socket.io API, not over
   REST. Load the client that Volumio itself serves, emit the same event as the
   native UI and wait for its completion event. */
export async function saveQueueToPlaylist(name: string): Promise<boolean> {
  const socket = await openSocket();
  if (!socket) return false;

  return new Promise<boolean>((resolve) => {
    let settled = false;

    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      closeSocket(socket);
      resolve(ok);
    };

    const timer = window.setTimeout(() => finish(false), SAVE_TIMEOUT_MS);

    try {
      socket.on("pushSaveQueueToPlaylist", () => finish(true));
      socket.on("connect_error", () => finish(false));
      socket.on("connect_timeout", () => finish(false));
      socket.emit("saveQueueToPlaylist", { name });
    } catch {
      finish(false);
    }
  });
}

async function runPlaylistAction(
  event: string,
  payload: unknown,
  doneEvent: string,
): Promise<boolean> {
  const socket = await openSocket();
  if (!socket) return false;

  return new Promise<boolean>((resolve) => {
    let settled = false;

    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      closeSocket(socket);
      resolve(ok);
    };

    const timer = window.setTimeout(
      () => finish(false),
      PLAYLIST_TIMEOUT_MS,
    );

    try {
      socket.on(doneEvent, () => finish(true));
      socket.on("connect_error", () => finish(false));
      socket.on("connect_timeout", () => finish(false));
      socket.emit(event, payload);
    } catch {
      finish(false);
    }
  });
}

export function playPlaylist(name: string): Promise<boolean> {
  return runPlaylistAction("playPlaylist", { name }, "pushPlayPlaylist");
}

export function enqueuePlaylist(name: string): Promise<boolean> {
  return runPlaylistAction("enqueue", { name }, "pushEnqueue");
}

function normalizeUri(uri: unknown): string {
  return String(uri ?? "")
    .replace(/^\/+/, "")
    .replace(/^music-library\//, "")
    .replace(/^mnt\//, "");
}

function favouriteFromEvent(
  data: unknown,
  track: FavouriteTrack,
): boolean | null {
  if (!data || typeof data !== "object") return null;
  const message = data as {
    service?: unknown;
    uri?: unknown;
    favourite?: unknown;
  };
  if (normalizeUri(message.uri) !== normalizeUri(track.uri)) return null;
  if (message.service !== undefined && message.service !== track.service) {
    return null;
  }
  return Boolean(message.favourite);
}

function navBase(): string {
  return `http://${window.location.hostname}:3211`;
}

function favouriteUris(track: FavouriteTrack): string[] {
  const uris = [track.uri];
  if (track.service !== "webradio") {
    if (track.uri.startsWith("music-library/")) {
      uris.push(track.uri.replace(/^music-library\//, "mnt/"));
    } else if (track.uri.startsWith("mnt/")) {
      uris.push(track.uri.replace(/^mnt\//, "music-library/"));
    }
  }
  return [...new Set(uris)];
}

async function readFavourite(
  track: FavouriteTrack,
  uri: string,
): Promise<boolean | null> {
  const query = new URLSearchParams({ service: track.service, uri });
  try {
    const response = await fetch(`${navBase()}/favourite?${query.toString()}`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { favourite?: unknown };
    return Boolean(data.favourite);
  } catch {
    return null;
  }
}

/* The ui-nav server reads Volumio's favourites file directly. Volumio stores
   music URIs with a leading "mnt/" while getState reports "music-library/", so
   check both forms. */
export async function getFavourite(
  track: FavouriteTrack,
): Promise<boolean | null> {
  let found = false;
  for (const uri of favouriteUris(track)) {
    const value = await readFavourite(track, uri);
    if (value === null) return null;
    if (value) found = true;
  }
  return found;
}

export async function setFavourite(
  track: FavouriteTrack,
  currentlyFavourite: boolean,
): Promise<boolean | null> {
  const socket = await openSocket();
  if (!socket) return null;

  return new Promise<boolean | null>((resolve) => {
    let settled = false;

    const finish = (value: boolean | null): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      closeSocket(socket);
      resolve(value);
    };

    const timer = window.setTimeout(() => finish(null), FAVOURITE_TIMEOUT_MS);

    try {
      socket.on("urifavourites", (data) => {
        const value = favouriteFromEvent(data, track);
        if (value !== null) finish(value);
      });
      socket.on("connect_error", () => finish(null));
      socket.on("connect_timeout", () => finish(null));
      if (currentlyFavourite) {
        // Volumio's remove compares the URI exactly against the favourites
        // file, where music entries are stored with the "mnt/" prefix.
        const storedUri = track.uri.startsWith("music-library/")
          ? track.uri.replace(/^music-library\//, "mnt/")
          : track.uri;
        socket.emit("removeFromFavourites", {
          ...track,
          uri: storedUri,
        });
      } else {
        socket.emit("addToFavourites", track);
      }
    } catch {
      finish(null);
    }
  });
}

export function nextPlaylistName(
  names: string[],
  prefix = "Playlist",
): string {
  let highest = 0;
  for (const name of names) {
    if (name === prefix) {
      highest = Math.max(highest, 1);
      continue;
    }
    if (name.startsWith(`${prefix} `)) {
      const suffix = Number.parseInt(name.slice(prefix.length + 1), 10);
      if (Number.isFinite(suffix)) highest = Math.max(highest, suffix);
    }
  }
  return `${prefix} ${highest + 1}`;
}
