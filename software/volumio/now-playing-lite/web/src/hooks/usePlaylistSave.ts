import { useCallback, useEffect, useRef, useState } from "react";
import {
  nextPlaylistName,
  saveQueueToPlaylist,
} from "../lib/playlist";
import { getPlaylists } from "../lib/volumio";

export type PlaylistToastState =
  | { kind: "success"; name: string }
  | { kind: "error"; message: string };

const TOAST_MS = 4000;

export function usePlaylistSave(): {
  toast: PlaylistToastState | null;
  save: () => Promise<void>;
} {
  const [toast, setToast] = useState<PlaylistToastState | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const save = useCallback(async (): Promise<void> => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const name = nextPlaylistName(await getPlaylists());
      const ok = await saveQueueToPlaylist(name);
      setToast(
        ok
          ? { kind: "success", name }
          : { kind: "error", message: "No se pudo guardar la playlist" },
      );
    } catch {
      setToast({
        kind: "error",
        message: "No se pudo guardar la playlist",
      });
    } finally {
      busyRef.current = false;
    }
  }, []);

  return { toast, save };
}
