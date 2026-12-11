import type { MutableRefObject } from "react";
import { albumArtUrl, artistArtUrl } from "../lib/volumio";
import type { AlbumItem, ArtistItem, VolumioState } from "../lib/types";
import {
  Ambient,
  ArtistAvatar,
  BackIcon,
  ChevronRightIcon,
  ContextButton,
  LibraryRow,
  MetaText,
  NavLinkButton,
  PlayIcon,
  PlusIcon,
  RowArtwork,
  Screen,
  ScreenHeader,
  ScrollPager,
  SegmentedTabs,
  StatusMessage,
  Toast,
} from "../design-system";

function yearOf(value?: string): string {
  return value ? String(value).slice(0, 4) : "";
}

export interface LibraryBrowserProps {
  state: VolumioState | null;
  isAddMode: boolean;
  tab: "artists" | "albums";
  artist: ArtistItem | null;
  artists: ArtistItem[];
  albums: AlbumItem[];
  loading: boolean;
  error: Error | null;
  starting: AlbumItem | null;
  playError: string;
  added: string;
  scrollRef: MutableRefObject<HTMLDivElement | null>;
  onTabChange: (tab: "artists" | "albums") => void;
  onArtistSelect: (artist: ArtistItem) => void;
  onArtistBack: () => void;
  onAlbumSelect: (album: AlbumItem) => void;
}

export function LibraryBrowser({
  state,
  isAddMode,
  tab,
  artist,
  artists,
  albums,
  loading,
  error,
  starting,
  playError,
  added,
  scrollRef,
  onTabChange,
  onArtistSelect,
  onArtistBack,
  onAlbumSelect,
}: LibraryBrowserProps) {
  const isArtistList = !artist && tab === "artists";
  const artistAlbums = artist
    ? albums.filter((album) => album.artist === artist.title)
    : albums;
  const visibleCount = isArtistList ? artists.length : artistAlbums.length;
  const countLabel = loading
    ? ""
    : isArtistList
      ? visibleCount === 1
        ? "1 artista"
        : `${visibleCount} artistas`
      : visibleCount === 1
        ? "1 álbum"
        : `${visibleCount} álbumes`;
  const currentArtist = state?.artist;
  const currentAlbum = state?.album;

  return (
    <Screen layout="library" label="Biblioteca musical">
      <Ambient art={state?.albumart ? albumArtUrl(state.albumart) : ""} />

      <ScreenHeader
        left={
          <NavLinkButton
            to={isAddMode ? "/queue" : "/"}
            variant="back"
            icon={<BackIcon />}
          >
            {isAddMode ? "Cola" : "Ahora suena"}
          </NavLinkButton>
        }
        title={isAddMode ? "Añadir a la cola" : "Biblioteca"}
        right={<MetaText>{countLabel}</MetaText>}
      />

      <SegmentedTabs
        label="Modo de biblioteca"
        value={tab}
        options={[
          { value: "artists", label: "Artistas" },
          { value: "albums", label: "Álbumes" },
        ]}
        onChange={onTabChange}
      />

      <div className="library-body">
        {artist ? (
          <div className="library-context">
            <ContextButton icon={<BackIcon />} onClick={onArtistBack}>
              Artistas
            </ContextButton>
            <strong>{artist.title}</strong>
          </div>
        ) : null}

        <div className="screen-content">
          <div
            className="library-scroll"
            ref={(node) => {
              scrollRef.current = node;
            }}
          >
            {loading ? (
              <StatusMessage variant="library">Cargando biblioteca…</StatusMessage>
            ) : null}
            {!loading && error ? (
              <StatusMessage variant="library">
                No se pudo cargar la biblioteca
              </StatusMessage>
            ) : null}
            {!loading && !error && visibleCount === 0 ? (
              <StatusMessage variant="library">
                {isArtistList ? "No hay artistas" : "No hay álbumes"}
              </StatusMessage>
            ) : null}

            {visibleCount > 0 ? (
              <div className="library-list">
                {isArtistList
                  ? artists.map((item) => (
                      <LibraryRow
                        key={item.title}
                        media={
                          <ArtistAvatar
                            name={item.title}
                            src={artistArtUrl(item.title)}
                          />
                        }
                        title={item.title}
                        subtitle={
                          item.count === 1 ? "1 álbum" : `${item.count} álbumes`
                        }
                        action={<ChevronRightIcon />}
                        onClick={() => onArtistSelect(item)}
                      />
                    ))
                  : artistAlbums.map((album) => {
                      const isCurrent =
                        album.title === currentAlbum &&
                        album.artist === currentArtist;
                      return (
                        <LibraryRow
                          key={album.uri}
                          media={
                            <RowArtwork
                              variant="library"
                              src={albumArtUrl(album.albumart)}
                            />
                          }
                          title={album.title}
                          subtitle={[album.artist, yearOf(album.year)]
                            .filter(Boolean)
                            .join(" · ")}
                          action={isAddMode ? <PlusIcon /> : <PlayIcon />}
                          current={isCurrent}
                          disabled={Boolean(starting)}
                          onClick={() => onAlbumSelect(album)}
                        />
                      );
                    })}
              </div>
            ) : null}

            {playError ? (
              <StatusMessage variant="library-error">{playError}</StatusMessage>
            ) : null}
          </div>
          <ScrollPager
            targetRef={scrollRef}
            revision={`${tab}:${artist?.title || ""}:${visibleCount}:${loading}:${Boolean(error)}`}
          />
        </div>
      </div>

      {starting ? (
        <Toast variant="library-busy">
          {isAddMode ? "Añadiendo" : "Iniciando"} «{starting.title}»…
        </Toast>
      ) : null}

      {added ? (
        <Toast variant="library-success">Añadido «{added}» a la cola</Toast>
      ) : null}
    </Screen>
  );
}
