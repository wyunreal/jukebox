import { useEffect, useMemo, useState } from "react";
import type { VolumioState } from "../lib/types";

export function useElapsed(state: VolumioState | null): {
  elapsed: number;
  duration: number;
} {
  const base = useMemo(
    () => ({
      seek: Number(state?.seek) || 0,
      at: Date.now(),
      playing: state?.status === "play",
      key: state?.uri || state?.title || "",
    }),
    [state?.seek, state?.status, state?.uri, state?.title],
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!base.playing) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [base.playing, base.key]);

  const duration = Number(state?.duration) || 0;
  let elapsed = base.seek / 1000;
  if (base.playing) elapsed += Math.max(0, (now - base.at) / 1000);
  if (duration > 0) elapsed = Math.min(elapsed, duration);

  return { elapsed, duration };
}
