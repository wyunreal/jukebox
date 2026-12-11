const VOLUMIO_PORT = 3000;
const REQUEST_TIMEOUT_MS = 3000;

function resolveBase() {
  const override = new URLSearchParams(window.location.search).get("volumio");
  if (override) return override.replace(/\/+$/, "");
  const host = window.location.hostname || "localhost";
  return `${window.location.protocol}//${host}:${VOLUMIO_PORT}`;
}

export const VOLUMIO_BASE = resolveBase();

async function request(path, timeout = REQUEST_TIMEOUT_MS) {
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

export async function getState() {
  const response = await request("/api/v1/getState");
  return response.json();
}

export async function getQueue() {
  const response = await request("/api/v1/getQueue");
  return response.json();
}

export async function sendCommand(cmd, params = {}) {
  const query = new URLSearchParams({ cmd, ...params });
  try {
    return await request(`/api/v1/commands/?${query.toString()}`, 4000);
  } catch {
    return null;
  }
}

export function albumArtUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `${VOLUMIO_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}
