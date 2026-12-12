import type {
  BrowseResponse,
  QueueItem,
  ReplaceAndPlayResponse,
  VolumioState,
} from "./types";

const VOLUMIO_PORT = 3000;
const REQUEST_TIMEOUT_MS = 3000;

type CommandParams = Record<string, string | number>;

function resolveBase(): string {
  const override = new URLSearchParams(window.location.search).get("volumio");
  if (override) return override.replace(/\/+$/, "");
  const host = window.location.hostname;
  return `${window.location.protocol}//${host}:${VOLUMIO_PORT}`;
}

export const VOLUMIO_BASE = resolveBase();

async function request(path: string, timeout = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${VOLUMIO_BASE}${path}`, {
      cache: "no-store",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Volumio HTTP ${response.status}`);
    return response;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function getState(): Promise<VolumioState> {
  const response = await request("/api/v1/getState");
  return (await response.json()) as VolumioState;
}

export async function getQueue(): Promise<{ queue?: QueueItem[] }> {
  const response = await request("/api/v1/getQueue");
  return (await response.json()) as { queue?: QueueItem[] };
}

export async function getBrowse(uri: string): Promise<BrowseResponse> {
  const query = new URLSearchParams({ uri });
  const response = await request(`/api/v1/browse?${query.toString()}`, 8000);
  return (await response.json()) as BrowseResponse;
}

export async function getPlaylists(): Promise<string[]> {
  const response = await request("/api/v1/listplaylists");
  const data = (await response.json()) as unknown;
  if (!Array.isArray(data)) return [];
  return data.filter((name): name is string => typeof name === "string");
}

export interface ItemMetadata {
  title?: string;
  albumart?: string;
}

export async function replaceAndPlay(
  uri: string,
  service = "mpd",
  metadata: ItemMetadata = {},
): Promise<ReplaceAndPlayResponse | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${VOLUMIO_BASE}/api/v1/replaceAndPlay`, {
      method: "POST",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ uri, service, ...metadata }),
    });
    window.clearTimeout(timer);
    if (!response.ok) return null;
    return (await response.json()) as ReplaceAndPlayResponse;
  } catch {
    window.clearTimeout(timer);
    return null;
  }
}


export async function addToQueue(
  uri: string,
  service = "mpd",
  metadata: ItemMetadata = {},
): Promise<ReplaceAndPlayResponse | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${VOLUMIO_BASE}/api/v1/addToQueue`, {
      method: "POST",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ uri, service, ...metadata }),
    });
    window.clearTimeout(timer);
    if (!response.ok) return null;
    return (await response.json()) as ReplaceAndPlayResponse;
  } catch {
    window.clearTimeout(timer);
    return null;
  }
}

export async function sendCommand(
  cmd: string,
  params: CommandParams = {},
): Promise<Response | null> {
  const query = new URLSearchParams({ cmd });
  for (const [key, value] of Object.entries(params)) {
    query.set(key, String(value));
  }
  try {
    return await request(`/api/v1/commands/?${query.toString()}`, 4000);
  } catch {
    return null;
  }
}

export function albumArtUrl(path?: string | null): string {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `${VOLUMIO_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function artistArtUrl(name?: string | null): string {
  if (!name) return "";
  const web = `${encodeURIComponent(name)}//extralarge`;
  return `${VOLUMIO_BASE}/albumart?web=${web}&icon=users`;
}
