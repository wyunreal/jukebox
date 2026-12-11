import { useCallback, useEffect, useRef, useState } from "react";
import { getQueue } from "../lib/volumio";
import type { QueueItem } from "../lib/types";

const POLL_MS = 5000;

export function useQueue(): {
  queue: QueueItem[];
  loading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
} {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const aliveRef = useRef(true);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const data = await getQueue();
      if (!aliveRef.current) return;
      setQueue(Array.isArray(data?.queue) ? data.queue : []);
      setError(null);
    } catch (err) {
      if (!aliveRef.current) return;
      setError(err as Error);
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    let stopped = false;
    let timer: number | undefined;
    const tick = async (): Promise<void> => {
      await refresh();
      if (!stopped) timer = window.setTimeout(() => void tick(), POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      aliveRef.current = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [refresh]);

  return { queue, loading, error, refresh };
}
