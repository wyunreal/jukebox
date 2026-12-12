import { useCallback, useEffect, useRef, useState } from "react";
import {
  enqueuePlaylist as enqueuePlaylistCommand,
  playPlaylist as playPlaylistCommand,
} from "../lib/playlist";
import { addToQueue, getState, replaceAndPlay, sendCommand } from "../lib/volumio";
import type { RadioItem, VolumioState } from "../lib/types";

const POLL_MS = 1000;

type OptimisticUpdate = (previous: VolumioState) => VolumioState;
type CommandParams = Record<string, string | number>;

export function useVolumio() {
  const [state, setState] = useState<VolumioState | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const aliveRef = useRef(true);
  const timerRef = useRef<number | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const next = await getState();
      if (!aliveRef.current) return;
      setState(next);
      setError(null);
    } catch (err) {
      if (!aliveRef.current) return;
      setError(err as Error);
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    let stopped = false;
    const tick = async (): Promise<void> => {
      await refresh();
      if (!stopped) timerRef.current = window.setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      aliveRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [refresh]);

  const run = useCallback(
    (
      cmd: string,
      params: CommandParams = {},
      optimistic?: OptimisticUpdate,
    ): Promise<Response | null> => {
      if (optimistic) {
        setState((previous) => (previous ? optimistic(previous) : previous));
      }
      return sendCommand(cmd, params).then((response) => {
        if (!response) setError(new Error("Volumio command failed"));
        return response;
      });
    },
    [],
  );

  const toggle = useCallback(
    () =>
      run("toggle", {}, (previous) => ({
        ...previous,
        status: previous.status === "play" ? "pause" : "play",
      })),
    [run],
  );

  const next = useCallback(() => run("next", {}), [run]);
  const prev = useCallback(() => run("prev", {}), [run]);

  const playAt = useCallback(
    (index: number) =>
      run("play", { N: index }, (previous) => ({
        ...previous,
        position: index,
        status: "play",
      })),
    [run],
  );

  const playAlbum = useCallback(async (uri: string): Promise<boolean> => {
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

  const addAlbum = useCallback(async (uri: string): Promise<boolean> => {
    const response = await addToQueue(uri);
    if (!response || response.response !== "success") {
      setError(new Error("No se pudo añadir el álbum"));
      return false;
    }
    setError(null);
    return true;
  }, []);

  const playRadio = useCallback(async (station: RadioItem): Promise<boolean> => {
    const response = await replaceAndPlay(station.uri, "webradio", {
      title: station.title,
      albumart: station.albumart,
    });
    if (!response || response.response !== "success") {
      setError(new Error("No se pudo iniciar la emisora"));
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

  const addRadio = useCallback(async (station: RadioItem): Promise<boolean> => {
    const response = await addToQueue(station.uri, "webradio", {
      title: station.title,
      albumart: station.albumart,
    });
    if (!response || response.response !== "success") {
      setError(new Error("No se pudo añadir la emisora"));
      return false;
    }
    setError(null);
    return true;
  }, []);

  const playPlaylist = useCallback(async (name: string): Promise<boolean> => {
    const ok = await playPlaylistCommand(name);
    if (!ok) {
      setError(new Error("No se pudo iniciar la playlist"));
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

  const addPlaylist = useCallback(async (name: string): Promise<boolean> => {
    const ok = await enqueuePlaylistCommand(name);
    if (!ok) {
      setError(new Error("No se pudo añadir la playlist"));
      return false;
    }
    setError(null);
    return true;
  }, []);

  const clearQueue = useCallback(
    () =>
      run("clearQueue", {}, (previous) => ({
        ...previous,
        status: "stop",
        position: 0,
        seek: 0,
      })),
    [run],
  );

  const seek = useCallback(
    (seconds: number) => {
      const position = Math.max(0, Math.round(seconds));
      return run("seek", { position }, (previous) => ({
        ...previous,
        seek: position * 1000,
      }));
    },
    [run],
  );

  const setVolume = useCallback(
    (value: number) => {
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

  const toggleShuffle = useCallback(() => {
    const next = !state?.random;
    return run("random", { value: String(next) }, (previous) => ({
      ...previous,
      random: next,
    }));
  }, [run, state?.random]);

  const toggleRepeat = useCallback(() => {
    const next = !state?.repeat;
    return run("repeat", { value: String(next) }, (previous) => ({
      ...previous,
      repeat: next,
      repeatSingle: false,
    }));
  }, [run, state?.repeat]);

  return {
    state,
    error,
    refresh,
    actions: {
      toggle,
      next,
      prev,
      playAt,
      playAlbum,
      addAlbum,
      playRadio,
      addRadio,
      playPlaylist,
      addPlaylist,
      clearQueue,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      toggleRepeat,
    },
  };
}

export type VolumioHookResult = ReturnType<typeof useVolumio>;
