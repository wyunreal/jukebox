import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useBrowse } from "../hooks/useBrowse";
import type {
  AlbumItem,
  ArtistItem,
  BrowseItem,
  VolumioActions,
  VolumioState,
} from "../lib/types";
import { LibraryBrowser } from "./LibraryBrowser";

function isAlbumItem(item: BrowseItem): item is AlbumItem {
  return (
    item?.type === "folder" &&
    Boolean(item.title) &&
    Boolean(item.artist) &&
    item.artist !== "*"
  );
}

export function LibraryView({
  state,
  actions,
  mode = "play",
}: {
  state: VolumioState | null;
  actions: VolumioActions;
  mode?: "play" | "add";
}) {
  const isAddMode = mode === "add";
  const navigate = useNavigate();
  const [tab, setTab] = useState<"artists" | "albums">("artists");
  const [artist, setArtist] = useState<ArtistItem | null>(null);
  const [starting, setStarting] = useState<AlbumItem | null>(null);
  const [playError, setPlayError] = useState("");
  const [added, setAdded] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // albums:// is fast on this box; artists:// can block for many seconds. Build
  // the artist index from the album list and fetch artist art lazily instead.
  const { items, loading, error } = useBrowse("albums://");

  const albums = useMemo(
    () =>
      items
        .filter(isAlbumItem)
        .sort((a, b) => {
          const byArtist = a.artist.localeCompare(b.artist, "es");
          if (byArtist) return byArtist;
          const byYear = (a.year || "").localeCompare(b.year || "");
          if (byYear) return byYear;
          return a.title.localeCompare(b.title, "es");
        }),
    [items],
  );

  const artists = useMemo(() => {
    const byName = new Map<string, ArtistItem>();
    for (const album of albums) {
      const name = album.artist;
      const entry = byName.get(name);
      if (entry) entry.count += 1;
      else byName.set(name, { title: name, count: 1 });
    }
    return [...byName.values()].sort((a, b) =>
      a.title.localeCompare(b.title, "es"),
    );
  }, [albums]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [artist, tab]);

  useEffect(() => {
    if (!added) return undefined;
    const timer = window.setTimeout(() => setAdded(""), 3000);
    return () => window.clearTimeout(timer);
  }, [added]);

  function selectTab(next: "artists" | "albums"): void {
    setArtist(null);
    setPlayError("");
    setAdded("");
    setTab(next);
  }

  function selectArtist(next: ArtistItem): void {
    setArtist(next);
    setPlayError("");
    setAdded("");
  }

  function clearArtist(): void {
    setArtist(null);
  }

  async function handleAlbum(album: AlbumItem): Promise<void> {
    setStarting(album);
    setPlayError("");
    setAdded("");
    if (isAddMode) {
      const ok = await actions.addAlbum(album.uri);
      setStarting(null);
      if (ok) setAdded(album.title);
      else setPlayError("No se pudo añadir el álbum");
      return;
    }
    const ok = await actions.playAlbum(album.uri);
    setStarting(null);
    if (ok) navigate("/");
    else setPlayError("No se pudo iniciar el álbum");
  }

  return (
    <LibraryBrowser
      state={state}
      isAddMode={isAddMode}
      tab={tab}
      artist={artist}
      artists={artists}
      albums={albums}
      loading={loading}
      error={error}
      starting={starting}
      playError={playError}
      added={added}
      scrollRef={scrollRef}
      onTabChange={selectTab}
      onArtistSelect={selectArtist}
      onArtistBack={clearArtist}
      onAlbumSelect={(album) => void handleAlbum(album)}
    />
  );
}
