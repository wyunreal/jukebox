import { useCallback, useEffect, useRef, useState } from "react";
import { getState, replaceAndPlay, sendCommand } from "../lib/volumio.js";

const POLL_MS = 1000;

export function useVolumio() {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const aliveRef = useRef(true);
  const timerRef = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const next = await getState();
      if (!aliveRef.current) return;
      setState(next);
      setError(null);
    } catch (err) {
      if (!aliveRef.current) return;
      setError(err);
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    let stopped = false;
    const tick = async () => {
      await refresh();
      if (!stopped) timerRef.current = window.setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
      aliveRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [refresh]);

  const run = useCallback((cmd, params, optimistic) => {
    if (optimistic) {
      setState((previous) => (previous ? optimistic(previous) : previous));
    }
    return sendCommand(cmd, params).then((response) => {
      if (!response) setError(new Error("Volumio command failed"));
      return response;
    });
  }, []);

  const toggle = useCallback(
    () =>
      run("toggle", {}, (previous) => ({
        ...previous,
        status: previous.status === "play" ? "pause" : "play",
      })),
    [run],
  );

  const next = useCallback(() => run("next"), [run]);
  const prev = useCallback(() => run("prev"), [run]);

  const playAt = useCallback(
    (index) =>
      run("play", { N: index }, (previous) => ({
        ...previous,
        position: index,
        status: "play",
      })),
    [run],
  );

  const playAlbum = useCallback(async (uri) => {
    const response = await replaceAndPlay(uri);
    if (!response || response.response !== "success") {
      setError(new Error("No se pudo iniciar el álbum"));
      return false;
    }
    setState((previous) =>
      previous
        ? { ...previous, position: 0, seek: 0, status: "play" }
        : previous,
    );
    setError(null);
    return true;
  }, []);

  const seek = useCallback(
    (seconds) => {
      const position = Math.max(0, Math.round(seconds));
      return run("seek", { position }, (previous) => ({
        ...previous,
        seek: position * 1000,
      }));
    },
    [run],
  );

  const setVolume = useCallback(
    (value) => {
      const volume = Math.max(0, Math.min(100, Math.round(value)));
      return run("volume", { volume }, (previous) => ({
        ...previous,
        volume: String(volume),
        mute: false,
      }));
    },
    [run],
  );

  const toggleMute = useCallback(
    () =>
      run(
        "volume",
        { volume: state?.mute ? "unmute" : "mute" },
        (previous) => ({ ...previous, mute: !previous.mute }),
      ),
    [run, state?.mute],
  );

  return {
    state,
    error,
    refresh,
    actions: { toggle, next, prev, playAt, playAlbum, seek, setVolume, toggleMute },
  };
}
