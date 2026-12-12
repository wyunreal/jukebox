import { useCallback, useEffect, useRef, useState } from "react";
import {
  getFavourite,
  setFavourite,
  type FavouriteTrack,
} from "../lib/playlist";
import type { VolumioState } from "../lib/types";

function trackFromState(state: VolumioState | null): FavouriteTrack | null {
  if (!state?.service || !state.uri) return null;
  return {
    service: state.service,
    uri: state.uri,
    title:
      state.service === "webradio" ? state.artist || state.title : state.title,
    artist: state.artist,
    album: state.album,
    albumart: state.albumart,
  };
}

export function useFavourite(state: VolumioState | null): {
  favourite: boolean;
  busy: boolean;
  toggle: () => Promise<void>;
} {
  const [favourite, setFavouriteState] = useState(false);
  const [busy, setBusy] = useState(false);
  const favouriteRef = useRef(false);
  const busyRef = useRef(false);
  const trackRef = useRef<FavouriteTrack | null>(null);
  const requestRef = useRef(0);
  const aliveRef = useRef(true);

  const track = trackFromState(state);
  const trackKey = track ? `${track.service}\n${track.uri}` : "";

  useEffect(() => {
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    trackRef.current = track;
    const request = ++requestRef.current;
    favouriteRef.current = false;
    busyRef.current = false;
    setFavouriteState(false);
    setBusy(false);
    if (!track) return undefined;

    let alive = true;
    void getFavourite(track).then((value) => {
      if (!alive || request !== requestRef.current || value === null) return;
      favouriteRef.current = value;
      setFavouriteState(value);
    });
    return () => {
      alive = false;
    };
    // The track identity is service + uri; metadata changes do not re-query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackKey]);

  const toggle = useCallback(async (): Promise<void> => {
    const current = trackRef.current;
    if (!current || busyRef.current) return;

    const request = ++requestRef.current;
    const previous = favouriteRef.current;
    busyRef.current = true;
    setBusy(true);

    try {
      // Read first so a physical key press can never add a duplicate.
      const before = await getFavourite(current);
      if (!aliveRef.current || request !== requestRef.current) return;
      if (before === null) return;
      favouriteRef.current = before;
      setFavouriteState(before);

      const result = await setFavourite(current, before);
      if (!aliveRef.current || request !== requestRef.current) return;

      // The event carries the result, but re-read the backend as the source of
      // truth once the command has finished.
      const after = await getFavourite(current);
      if (!aliveRef.current || request !== requestRef.current) return;
      const resolved = after ?? result ?? before;
      favouriteRef.current = resolved;
      setFavouriteState(resolved);
    } catch {
      if (aliveRef.current && request === requestRef.current) {
        favouriteRef.current = previous;
        setFavouriteState(previous);
      }
    } finally {
      if (aliveRef.current && request === requestRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }, []);

  return { favourite, busy, toggle };
}
