import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useBrowse } from "../hooks/useBrowse";
import type {
  AlbumItem,
  ArtistItem,
  BrowseItem,
  PlaylistItem,
  RadioItem,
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

function isPlaylistItem(
  item: BrowseItem,
): item is PlaylistItem & BrowseItem {
  return (
    item?.type === "playlist" &&
    Boolean(item.title) &&
    Boolean(item.uri)
  );
}

function albumKey(artist: string, album: string): string {
  return `${artist.trim().toLocaleLowerCase("es")}\u0000${album
    .trim()
    .toLocaleLowerCase("es")}`;
}

function buildArtists(albums: AlbumItem[]): ArtistItem[] {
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
  const [tab, setTab] = useState<
    "artists" | "albums" | "playlists" | "radio"
  >("artists");
  const [artist, setArtist] = useState<ArtistItem | null>(null);
  const [radioPath, setRadioPath] = useState<RadioItem[]>([]);
  const [starting, setStarting] = useState<{ title: string } | null>(null);
  const [playError, setPlayError] = useState("");
  const [added, setAdded] = useState("");
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // albums:// is fast on this box; artists:// can block for many seconds. Build
  // the artist index from the album list and fetch artist art lazily instead.
  const { items, loading, error } = useBrowse("albums://");
  const favourites = useBrowse("favourites");
  const playlistBrowse = useBrowse("playlists");
  const radioUri = radioPath[radioPath.length - 1]?.uri || "radio";
  const radioBrowse = useBrowse(radioUri);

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

  const favouriteAlbumKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const item of favourites.items) {
      if (item.artist && item.album) {
        keys.add(albumKey(item.artist, item.album));
      }
    }
    return keys;
  }, [favourites.items]);

  const visibleAlbums = useMemo(
    () =>
      favouritesOnly
        ? albums.filter((album) =>
            favouriteAlbumKeys.has(albumKey(album.artist, album.title)),
          )
        : albums,
    [albums, favouriteAlbumKeys, favouritesOnly],
  );

  const artists = useMemo(() => buildArtists(visibleAlbums), [visibleAlbums]);

  const playlists = useMemo(
    () =>
      playlistBrowse.items
        .filter(isPlaylistItem)
        .sort((a, b) => a.title.localeCompare(b.title, "es")),
    [playlistBrowse.items],
  );

  const radioItems = useMemo(() => {
    const valid: RadioItem[] = [];
    for (const item of radioBrowse.items) {
      if (item.title && item.uri) {
        valid.push({ ...item, title: item.title, uri: item.uri });
      }
    }
    return valid;
  }, [radioBrowse.items]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [artist, tab, favouritesOnly, radioPath]);

  useEffect(() => {
    if (!added) return undefined;
    const timer = window.setTimeout(() => setAdded(""), 3000);
    return () => window.clearTimeout(timer);
  }, [added]);

  function selectTab(
    next: "artists" | "albums" | "playlists" | "radio",
  ): void {
    setArtist(null);
    setRadioPath([]);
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

  function selectRadioCategory(next: RadioItem): void {
    setRadioPath((path) => [...path, next]);
    setPlayError("");
    setAdded("");
  }

  function clearRadioCategory(): void {
    setRadioPath((path) => path.slice(0, -1));
    setPlayError("");
    setAdded("");
  }

  function toggleFavouritesFilter(): void {
    setFavouritesOnly((value) => !value);
    setPlayError("");
    setAdded("");
  }

  async function handleAlbum(album: AlbumItem): Promise<void> {
    setStarting({ title: album.title });
    setPlayError("");
    setAdded("");
    if (isAddMode) {
      const ok = await actions.addAlbum(album.uri);
      setStarting(null);
      if (ok) setAdded(`Añadido «${album.title}» a la cola`);
      else setPlayError("No se pudo añadir el álbum");
      return;
    }
    const ok = await actions.playAlbum(album.uri);
    setStarting(null);
    if (ok) navigate("/");
    else setPlayError("No se pudo iniciar el álbum");
  }

  async function handleRadio(station: RadioItem): Promise<void> {
    setStarting({ title: station.title });
    setPlayError("");
    setAdded("");
    if (isAddMode) {
      const ok = await actions.addRadio(station);
      setStarting(null);
      if (ok) setAdded(`Añadida «${station.title}» a la cola`);
      else setPlayError("No se pudo añadir la emisora");
      return;
    }
    const ok = await actions.playRadio(station);
    setStarting(null);
    if (ok) navigate("/");
    else setPlayError("No se pudo iniciar la emisora");
  }

  async function handlePlaylist(playlist: PlaylistItem): Promise<void> {
    setStarting({ title: playlist.title });
    setPlayError("");
    setAdded("");
    if (isAddMode) {
      const ok = await actions.addPlaylist(playlist.title);
      setStarting(null);
      if (ok) setAdded(`Añadida «${playlist.title}» a la cola`);
      else setPlayError("No se pudo añadir la playlist");
      return;
    }
    const ok = await actions.playPlaylist(playlist.title);
    setStarting(null);
    if (ok) navigate("/");
    else setPlayError("No se pudo iniciar la playlist");
  }

  return (
    <LibraryBrowser
      state={state}
      isAddMode={isAddMode}
      tab={tab}
      artist={artist}
      artists={artists}
      albums={visibleAlbums}
      playlists={playlists}
      radioItems={radioItems}
      radioPath={radioPath}
      loading={loading}
      error={error}
      playlistsLoading={playlistBrowse.loading}
      playlistsError={Boolean(playlistBrowse.error)}
      radioLoading={radioBrowse.loading}
      radioError={Boolean(radioBrowse.error)}
      favouritesOnly={favouritesOnly}
      favouritesLoading={favourites.loading}
      favouritesError={Boolean(favourites.error)}
      starting={starting}
      playError={playError}
      added={added}
      scrollRef={scrollRef}
      onTabChange={selectTab}
      onArtistSelect={selectArtist}
      onArtistBack={clearArtist}
      onToggleFavouritesFilter={toggleFavouritesFilter}
      onAlbumSelect={(album) => void handleAlbum(album)}
      onRadioCategorySelect={selectRadioCategory}
      onRadioBack={clearRadioCategory}
      onRadioSelect={(station) => void handleRadio(station)}
      onPlaylistSelect={(playlist) => void handlePlaylist(playlist)}
    />
  );
}
