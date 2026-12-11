import { useCallback, useEffect, useRef, useState } from "react";
import { getQueue } from "../lib/volumio.js";

const POLL_MS = 5000;

export function useQueue() {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const aliveRef = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const data = await getQueue();
      if (!aliveRef.current) return;
      setQueue(Array.isArray(data?.queue) ? data.queue : []);
      setError(null);
    } catch (err) {
      if (!aliveRef.current) return;
      setError(err);
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    let stopped = false;
    let timer;
    const tick = async () => {
      await refresh();
      if (!stopped) timer = window.setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
      aliveRef.current = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [refresh]);

  return { queue, loading, error, refresh };
}
