import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { albumArtUrl, artistArtUrl } from "../lib/volumio.js";
import { useBrowse } from "../hooks/useBrowse.js";
import { ScrollPager } from "./ScrollPager.jsx";
import {
  BackIcon,
  ChevronRightIcon,
  MusicIcon,
  PlayIcon,
} from "./Icons.jsx";

function AlbumArt({ path }) {
  const [failed, setFailed] = useState(false);
  const src = albumArtUrl(path);

  useEffect(() => setFailed(false), [src]);

  return (
    <span className="library-art">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          onError={() => setFailed(true)}
        />
      ) : (
        <MusicIcon />
      )}
    </span>
  );
}

function ArtistAvatar({ name, path }) {
  const [failed, setFailed] = useState(false);
  const src = albumArtUrl(path);
  const initial = String(name || "?").trim().charAt(0).toUpperCase() || "?";

  useEffect(() => setFailed(false), [src]);

  return (
    <span className="library-avatar" aria-hidden="true">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          onError={() => setFailed(true)}
        />
      ) : (
        initial
      )}
    </span>
  );
}

function isAlbumItem(item) {
  return (
    item?.type === "folder" &&
    Boolean(item.title) &&
    Boolean(item.artist) &&
    item.artist !== "*"
  );
}

function yearOf(value) {
  return value ? String(value).slice(0, 4) : "";
}

export function LibraryView({ state, actions }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState("artists");
  const [artist, setArtist] = useState(null);
  const [starting, setStarting] = useState(null);
  const [playError, setPlayError] = useState("");
  const scrollRef = useRef(null);

  // albums:// is fast on this box; artists:// can block for many seconds. Build
  // the artist index from the album list and fetch artist art lazily instead.
  const { items, loading, error } = useBrowse("albums://");
  const isArtistList = !artist && tab === "artists";

  const albums = useMemo(
    () =>
      items
        .filter(isAlbumItem)
        .sort((a, b) => {
          const byArtist = (a.artist || "").localeCompare(b.artist || "", "es");
          if (byArtist) return byArtist;
          const byYear = (a.year || "").localeCompare(b.year || "");
          if (byYear) return byYear;
          return (a.title || "").localeCompare(b.title || "", "es");
        }),
    [items],
  );

  const artists = useMemo(() => {
    const byName = new Map();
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

  const artistAlbums = artist
    ? albums.filter((album) => album.artist === artist.title)
    : albums;
  const visible = isArtistList ? artists : artistAlbums;

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [artist, tab]);
  const count = visible.length;
  const countLabel = loading
    ? ""
    : isArtistList
      ? count === 1
        ? "1 artista"
        : `${count} artistas`
      : count === 1
        ? "1 álbum"
        : `${count} álbumes`;

  function selectTab(next) {
    setArtist(null);
    setPlayError("");
    setTab(next);
  }

  async function playAlbum(album) {
    if (starting) return;
    setStarting(album);
    setPlayError("");
    const ok = await actions.playAlbum(album.uri);
    setStarting(null);
    if (ok) navigate("/");
    else setPlayError("No se pudo iniciar el álbum");
  }

  const currentArtist = state?.artist;
  const currentAlbum = state?.album;

  return (
    <section className="screen-view library-view" aria-label="Biblioteca musical">
      <div
        className="ambient"
        style={
          state?.albumart
            ? { backgroundImage: `url("${albumArtUrl(state.albumart)}")` }
            : undefined
        }
      />

      <header className="screen-top">
        <Link to="/" className="back-button">
          <BackIcon />
          <span>Ahora suena</span>
        </Link>
        <span className="screen-heading">Biblioteca</span>
        <span className="top-count">{countLabel}</span>
      </header>

      <div className="library-tabs" role="tablist" aria-label="Modo de biblioteca">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "artists"}
          className={`library-tab${tab === "artists" ? " is-active" : ""}`}
          onClick={() => selectTab("artists")}
        >
          Artistas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "albums"}
          className={`library-tab${tab === "albums" ? " is-active" : ""}`}
          onClick={() => selectTab("albums")}
        >
          Álbumes
        </button>
      </div>

      <div className="library-body">
        {artist ? (
          <div className="library-context">
            <button type="button" onClick={() => setArtist(null)}>
              <BackIcon />
              <span>Artistas</span>
            </button>
            <strong>{artist.title}</strong>
          </div>
        ) : null}

        <div className="screen-content">
          <div className="library-scroll" ref={scrollRef}>
            {loading ? <p className="library-status">Cargando biblioteca…</p> : null}
          {!loading && error ? (
            <p className="library-status">No se pudo cargar la biblioteca</p>
          ) : null}
          {!loading && !error && visible.length === 0 ? (
            <p className="library-status">
              {isArtistList ? "No hay artistas" : "No hay álbumes"}
            </p>
          ) : null}

          {visible.length > 0 ? (
            <div className="library-list">
              {isArtistList
                ? visible.map((item) => (
                    <button
                      key={item.uri}
                      type="button"
                      className="library-row"
                      onClick={() => {
                        setArtist(item);
                        setPlayError("");
                      }}
                    >
                      <ArtistAvatar name={item.title} path={artistArtUrl(item.title)} />
                      <span className="library-text">
                        <span className="library-title">{item.title}</span>
                        <span className="library-subtitle">
                          {item.count === 1 ? "1 álbum" : `${item.count} álbumes`}
                        </span>
                      </span>
                      <span className="library-action">
                        <ChevronRightIcon />
                      </span>
                    </button>
                  ))
                : visible.map((album) => {
                    const isCurrent =
                      album.title === currentAlbum &&
                      album.artist === currentArtist;
                    return (
                      <button
                        key={album.uri}
                        type="button"
                        className={`library-row${isCurrent ? " is-current" : ""}`}
                        onClick={() => playAlbum(album)}
                        disabled={Boolean(starting)}
                      >
                        <AlbumArt path={album.albumart} />
                        <span className="library-text">
                          <span className="library-title">{album.title}</span>
                          <span className="library-subtitle">
                            {[album.artist, yearOf(album.year)]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <span className="library-action">
                          <PlayIcon />
                        </span>
                      </button>
                    );
                  })}
            </div>
          ) : null}

            {playError ? <p className="library-error">{playError}</p> : null}
          </div>
          <ScrollPager
            targetRef={scrollRef}
            revision={`${tab}:${artist?.title || ""}:${visible.length}:${loading}:${Boolean(error)}`}
          />
        </div>
      </div>

      {starting ? (
        <div className="library-busy" role="status">
          Iniciando «{starting.title}»…
        </div>
      ) : null}
    </section>
  );
}
