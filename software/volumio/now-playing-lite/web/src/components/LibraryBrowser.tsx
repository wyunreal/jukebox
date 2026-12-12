import type { MutableRefObject } from "react";
import { albumArtUrl, artistArtUrl } from "../lib/volumio";
import type {
  AlbumItem,
  ArtistItem,
  PlaylistItem,
  VolumioState,
} from "../lib/types";
import {
  Ambient,
  ArtistAvatar,
  BackIcon,
  ChevronRightIcon,
  ContextButton,
  HeartIcon,
  IconButton,
  LibraryRow,
  MetaText,
  NavLinkButton,
  PlayIcon,
  PlusIcon,
  QueueIcon,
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
  tab: "artists" | "albums" | "playlists";
  artist: ArtistItem | null;
  artists: ArtistItem[];
  albums: AlbumItem[];
  playlists: PlaylistItem[];
  loading: boolean;
  error: Error | null;
  playlistsLoading: boolean;
  playlistsError: boolean;
  favouritesOnly: boolean;
  favouritesLoading: boolean;
  favouritesError: boolean;
  starting: { title: string } | null;
  playError: string;
  added: string;
  scrollRef: MutableRefObject<HTMLDivElement | null>;
  onTabChange: (tab: "artists" | "albums" | "playlists") => void;
  onArtistSelect: (artist: ArtistItem) => void;
  onArtistBack: () => void;
  onToggleFavouritesFilter: () => void;
  onAlbumSelect: (album: AlbumItem) => void;
  onPlaylistSelect: (playlist: PlaylistItem) => void;
}

export function LibraryBrowser({
  state,
  isAddMode,
  tab,
  artist,
  artists,
  albums,
  playlists,
  loading,
  error,
  playlistsLoading,
  playlistsError,
  favouritesOnly,
  favouritesLoading,
  favouritesError,
  starting,
  playError,
  added,
  scrollRef,
  onTabChange,
  onArtistSelect,
  onArtistBack,
  onToggleFavouritesFilter,
  onAlbumSelect,
  onPlaylistSelect,
}: LibraryBrowserProps) {
  const isPlaylistList = tab === "playlists";
  const isArtistList = !artist && tab === "artists";
  const artistAlbums = artist
    ? albums.filter((album) => album.artist === artist.title)
    : albums;
  const visibleCount = isArtistList
    ? artists.length
    : isPlaylistList
      ? playlists.length
      : artistAlbums.length;
  const baseLoading = isPlaylistList ? playlistsLoading : loading;
  const baseError = isPlaylistList ? playlistsError : Boolean(error);
  const filterRelevant = !isPlaylistList;
  const filterLoading = filterRelevant && favouritesOnly && favouritesLoading;
  const filterError = filterRelevant && favouritesOnly && favouritesError;
  const countLabel =
    baseLoading || filterLoading
      ? ""
      : isPlaylistList
        ? visibleCount === 1
          ? "1 playlist"
          : `${visibleCount} playlists`
        : isArtistList
          ? visibleCount === 1
            ? "1 artista"
            : `${visibleCount} artistas`
          : visibleCount === 1
            ? "1 álbum"
            : `${visibleCount} álbumes`;
  const emptyLabel = isPlaylistList
    ? "No hay playlists"
    : favouritesOnly
      ? isArtistList
        ? "No hay artistas con favoritos"
        : "No hay álbumes con favoritos"
      : isArtistList
        ? "No hay artistas"
        : "No hay álbumes";
  const showList =
    !baseLoading && !baseError && !filterLoading && !filterError && visibleCount > 0;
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
        right={
          isPlaylistList ? (
            <MetaText>{countLabel}</MetaText>
          ) : (
            <div className="library-header-actions">
              <IconButton
                variant="favourite"
                label={
                  favouritesOnly
                    ? "Mostrar todos los artistas y álbumes"
                    : "Mostrar solo favoritos"
                }
                title={
                  favouritesOnly
                    ? "Favoritos: activado"
                    : "Favoritos: desactivado"
                }
                icon={<HeartIcon />}
                onClick={onToggleFavouritesFilter}
                pressed={favouritesOnly}
              />
              <MetaText>{countLabel}</MetaText>
            </div>
          )
        }
      />

      <SegmentedTabs
        label="Modo de biblioteca"
        value={tab}
        options={[
          { value: "artists", label: "Artistas" },
          { value: "albums", label: "Álbumes" },
          { value: "playlists", label: "Playlists" },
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
            {baseLoading ? (
              <StatusMessage variant="library">
                {isPlaylistList ? "Cargando playlists…" : "Cargando biblioteca…"}
              </StatusMessage>
            ) : null}
            {!baseLoading && baseError ? (
              <StatusMessage variant="library">
                {isPlaylistList
                  ? "No se pudieron cargar las playlists"
                  : "No se pudo cargar la biblioteca"}
              </StatusMessage>
            ) : null}
            {!baseLoading && !baseError && filterLoading ? (
              <StatusMessage variant="library">Cargando favoritos…</StatusMessage>
            ) : null}
            {!baseLoading && !baseError && filterError ? (
              <StatusMessage variant="library">
                No se pudieron cargar los favoritos
              </StatusMessage>
            ) : null}
            {!baseLoading &&
            !baseError &&
            !filterLoading &&
            !filterError &&
            visibleCount === 0 ? (
              <StatusMessage variant="library">{emptyLabel}</StatusMessage>
            ) : null}

            {showList ? (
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
                  : isPlaylistList
                    ? playlists.map((playlist) => (
                        <LibraryRow
                          key={playlist.uri}
                          media={
                            <span className="library-art">
                              <QueueIcon />
                            </span>
                          }
                          title={playlist.title}
                          subtitle="Playlist"
                          action={isAddMode ? <PlusIcon /> : <PlayIcon />}
                          disabled={Boolean(starting)}
                          onClick={() => onPlaylistSelect(playlist)}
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
            revision={`${tab}:${artist?.title || ""}:${visibleCount}:${baseLoading}:${baseError}:${favouritesOnly}:${favouritesLoading}:${favouritesError}`}
          />
        </div>
      </div>

      {starting ? (
        <Toast variant="library-busy">
          {isAddMode ? "Añadiendo" : "Iniciando"} «{starting.title}»…
        </Toast>
      ) : null}

      {added ? <Toast variant="library-success">{added}</Toast> : null}
    </Screen>
  );
}
