import { useEffect, useState } from "react";

function localBase(port) {
  return `http://${window.location.hostname || "localhost"}:${port}`;
}

/* The existing SSE servers replay their last message to every new client. That
   is useful for the native UI, but this app must not open the queue or show a
   pot toast just because of an old event from a previous session. Ignore
   messages that arrive immediately after the stream opens. */
const REPLAY_GUARD_MS = 300;

function isReplay(openedAt) {
  return openedAt > 0 && Date.now() - openedAt < REPLAY_GUARD_MS;
}

export function usePotToast() {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let source;
    let openedAt = 0;
    try {
      source = new EventSource(`${localBase(3210)}/events`);
    } catch {
      return undefined;
    }
    source.onopen = () => {
      openedAt = Date.now();
    };
    source.onmessage = (event) => {
      if (isReplay(openedAt)) return;
      try {
        const message = JSON.parse(event.data);
        if (message && message.type) {
          setToast({ ...message, id: Date.now() });
        }
      } catch {
        /* ignore malformed events */
      }
    };
    return () => source.close();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return toast;
}

export function useNavCommands(onNav) {
  useEffect(() => {
    let source;
    let openedAt = 0;
    try {
      source = new EventSource(`${localBase(3211)}/events`);
    } catch {
      return undefined;
    }
    source.onopen = () => {
      openedAt = Date.now();
    };
    source.onmessage = (event) => {
      if (isReplay(openedAt)) return;
      try {
        const message = JSON.parse(event.data);
        if (message?.type === "nav" && message.view) onNav(message.view);
      } catch {
        /* ignore malformed events */
      }
    };
    return () => source.close();
  }, [onNav]);
}
