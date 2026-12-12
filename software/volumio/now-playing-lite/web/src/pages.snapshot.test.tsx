import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { useBrowse } from "./hooks/useBrowse";
import { useNavCommands, usePotToast } from "./hooks/useBoxEvents";
import { useElapsed } from "./hooks/useElapsed";
import { useFavourite } from "./hooks/useFavourite";
import { usePlaylistSave } from "./hooks/usePlaylistSave";
import { useQueue } from "./hooks/useQueue";
import { useVolumio } from "./hooks/useVolumio";
import type {
  BrowseItem,
  QueueItem,
  VolumioActions,
  VolumioState,
} from "./lib/types";
import { deferred, makeActions } from "../test/utils";

vi.mock("./hooks/useVolumio", () => ({ useVolumio: vi.fn() }));
vi.mock("./hooks/useElapsed", () => ({ useElapsed: vi.fn() }));
vi.mock("./hooks/useBoxEvents", () => ({
  useNavCommands: vi.fn(),
  usePotToast: vi.fn(),
}));
vi.mock("./hooks/useBrowse", () => ({ useBrowse: vi.fn() }));
vi.mock("./hooks/useQueue", () => ({ useQueue: vi.fn() }));
vi.mock("./hooks/usePlaylistSave", () => ({ usePlaylistSave: vi.fn() }));
vi.mock("./hooks/useFavourite", () => ({ useFavourite: vi.fn() }));

const playingState: VolumioState = {
  status: "play",
  title: "One",
  artist: "Metallica",
  album: "...And Justice for All",
  albumart: "/albumart/one.jpg",
  trackType: "flac",
  service: "mpd",
  volume: "50",
  mute: false,
  position: 0,
  seek: 10000,
  duration: 100,
};

const browseAlbums: BrowseItem[] = [
  {
    type: "folder",
    title: "Reload",
    artist: "Metallica",
    year: "1997-11-18",
    uri: "albums://Metallica/Reload",
    albumart: "/reload.jpg",
  },
  {
    type: "folder",
    title: "Master of Puppets",
    artist: "Metallica",
    year: "1986-03-03",
    uri: "albums://Metallica/Master%20of%20Puppets",
    albumart: "/master.jpg",
  },
  {
    type: "folder",
    title: "Space Metal",
    artist: "Arjen Anthony Lucassen's Star One",
    year: "2010-07-16",
    uri: "albums://Arjen/Space%20Metal",
    albumart: "/space.jpg",
  },
];

const browsePlaylists: BrowseItem[] = [
  {
    type: "playlist",
    title: "Playlist 1",
    uri: "playlists/Playlist 1",
    service: "mpd",
  },
  {
    type: "playlist",
    title: "Playlist 2",
    uri: "playlists/Playlist 2",
    service: "mpd",
  },
];

const browseRadioCategories: BrowseItem[] = [
  {
    type: "radio-category",
    service: "webradio",
    title: "Por género",
    uri: "radio/byGenre",
    albumart: "/genre.png",
  },
  {
    type: "radio-category",
    service: "webradio",
    title: "Por país",
    uri: "radio/tunein/location",
  },
];

const browseRadioStations: BrowseItem[] = [
  {
    type: "webradio",
    service: "webradio",
    title: "Radio Uno",
    artist: "MP3 (128 kbps)",
    uri: "http://radio.example/1",
    albumart: "/one.jpg",
  },
  {
    type: "webradio",
    service: "webradio",
    title: "Radio Dos",
    uri: "http://radio.example/2",
  },
];

const queue: QueueItem[] = [
  {
    uri: "a",
    name: "One",
    artist: "Metallica",
    album: "Justice",
    albumart: "/a.jpg",
    duration: 100,
  },
  {
    uri: "b",
    name: "Two",
    artist: "Metallica",
    album: "Justice",
    albumart: "/b.jpg",
    duration: 0,
  },
];

function setState(
  state: VolumioState | null = null,
  {
    error = null,
    actions = makeActions(),
  }: { error?: Error | null; actions?: VolumioActions } = {},
): void {
  vi.mocked(useVolumio).mockReturnValue({
    state,
    error,
    refresh: vi.fn(),
    actions,
  });
}

function renderPage(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function snap(container: HTMLElement): void {
  expect(container).toMatchSnapshot();
}

beforeEach(() => {
  setState();
  vi.mocked(useElapsed).mockReturnValue({ elapsed: 0, duration: 0 });
  vi.mocked(usePotToast).mockReturnValue(null);
  vi.mocked(useNavCommands).mockReset();
  vi.mocked(useBrowse).mockReturnValue({
    items: [],
    loading: false,
    error: null,
  });
  vi.mocked(useQueue).mockReturnValue({
    queue: [],
    loading: false,
    error: null,
    refresh: vi.fn(),
  });
  vi.mocked(usePlaylistSave).mockReturnValue({
    toast: null,
    save: vi.fn(),
  });
  vi.mocked(useFavourite).mockReturnValue({
    favourite: false,
    busy: false,
    toggle: vi.fn(),
  });
});

describe("page snapshots", () => {
  describe("Now Playing", () => {
    it("renders while connecting", () => {
      const { container } = renderPage("/");
      snap(container);
    });

    it("renders a playing track", () => {
      setState(playingState);
      vi.mocked(useElapsed).mockReturnValue({ elapsed: 25, duration: 100 });
      const { container } = renderPage("/");
      snap(container);
    });

    it("renders a paused track", () => {
      setState({ ...playingState, status: "pause" });
      const { container } = renderPage("/");
      snap(container);
    });

    it("renders a stopped track with an offline error", () => {
      setState(
        { ...playingState, status: "stop", disableUiControls: true },
        { error: new Error("offline") },
      );
      const { container } = renderPage("/");
      snap(container);
    });

    it("renders active shuffle and repeat toggles", () => {
      setState({ ...playingState, random: true, repeat: true });
      const { container } = renderPage("/");
      snap(container);
    });

    it("renders the artwork fallback", () => {
      setState(playingState);
      const { container } = renderPage("/");
      fireEvent.error(container.querySelector(".cover img")!);
      snap(container);
    });

    it("renders the pot overlay over Now Playing", () => {
      setState(playingState);
      vi.mocked(usePotToast).mockReturnValue({
        type: "bass",
        db: 1.25,
        max: 8,
      });
      const { container } = renderPage("/");
      snap(container);
    });

    it("renders an active favourite heart", () => {
      setState(playingState);
      vi.mocked(useFavourite).mockReturnValue({
        favourite: true,
        busy: false,
        toggle: vi.fn(),
      });
      const { container } = renderPage("/");
      snap(container);
    });

    it("renders the playlist saved toast", () => {
      setState(playingState);
      vi.mocked(usePlaylistSave).mockReturnValue({
        toast: { kind: "success", name: "Playlist 3" },
        save: vi.fn(),
      });
      const { container } = renderPage("/");
      snap(container);
    });
  });

  describe("Library", () => {
    it("renders the loading state", () => {
      vi.mocked(useBrowse).mockReturnValue({
        items: [],
        loading: true,
        error: null,
      });
      const { container } = renderPage("/library");
      snap(container);
    });

    it("renders the error state", () => {
      vi.mocked(useBrowse).mockReturnValue({
        items: [],
        loading: false,
        error: new Error("offline"),
      });
      const { container } = renderPage("/library");
      snap(container);
    });

    it("renders the empty artist state", () => {
      const { container } = renderPage("/library");
      snap(container);
    });

    it("renders the empty album state", () => {
      const { container } = renderPage("/library");
      fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
      snap(container);
    });

    it("renders the artist list", () => {
      vi.mocked(useBrowse).mockReturnValue({
        items: browseAlbums,
        loading: false,
        error: null,
      });
      const { container } = renderPage("/library");
      snap(container);
    });

    it("renders an artist's albums", () => {
      vi.mocked(useBrowse).mockReturnValue({
        items: browseAlbums,
        loading: false,
        error: null,
      });
      const { container } = renderPage("/library");
      fireEvent.click(screen.getByText("Metallica").closest("button")!);
      snap(container);
    });

    it("renders the library filtered by favourite tracks", () => {
      vi.mocked(useBrowse).mockImplementation((uri) =>
        uri === "favourites"
          ? {
              items: [
                {
                  type: "song",
                  title: "Fuel",
                  artist: "metallica",
                  album: "reload",
                  uri: "mnt/USB/Music/Reload/01 Fuel.flac",
                },
              ],
              loading: false,
              error: null,
            }
          : { items: browseAlbums, loading: false, error: null },
      );
      const { container } = renderPage("/library");
      fireEvent.click(
        screen.getByRole("button", { name: "Mostrar solo favoritos" }),
      );
      snap(container);
    });

    it("renders the playlist list", () => {
      vi.mocked(useBrowse).mockImplementation((uri) =>
        uri === "playlists"
          ? { items: browsePlaylists, loading: false, error: null }
          : { items: browseAlbums, loading: false, error: null },
      );
      const { container } = renderPage("/library");
      fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
      snap(container);
    });

    it("renders the radio categories", () => {
      vi.mocked(useBrowse).mockImplementation((uri) =>
        uri === "radio"
          ? { items: browseRadioCategories, loading: false, error: null }
          : { items: [], loading: false, error: null },
      );
      const { container } = renderPage("/library");
      fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
      snap(container);
    });

    it("renders the stations inside a radio category", () => {
      vi.mocked(useBrowse).mockImplementation((uri) => {
        if (uri === "radio") {
          return { items: browseRadioCategories, loading: false, error: null };
        }
        if (uri === "radio/byGenre") {
          return { items: browseRadioStations, loading: false, error: null };
        }
        return { items: [], loading: false, error: null };
      });
      const { container } = renderPage("/library");
      fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
      fireEvent.click(screen.getByText("Por género").closest("button")!);
      snap(container);
    });

    it("renders the direct album list with the current album", () => {
      vi.mocked(useBrowse).mockReturnValue({
        items: browseAlbums,
        loading: false,
        error: null,
      });
      setState({ ...playingState, album: "Reload", artist: "Metallica" });
      const { container } = renderPage("/library");
      fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
      snap(container);
    });

    it("renders add mode", () => {
      vi.mocked(useBrowse).mockReturnValue({
        items: browseAlbums,
        loading: false,
        error: null,
      });
      const { container } = renderPage("/library/add");
      fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
      snap(container);
    });

    it("renders the adding progress state", async () => {
      const pending = deferred<boolean>();
      vi.mocked(useBrowse).mockReturnValue({
        items: browseAlbums,
        loading: false,
        error: null,
      });
      setState(null, { actions: makeActions({ addAlbum: vi.fn(() => pending.promise) }) });
      const { container } = renderPage("/library/add");
      fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
      fireEvent.click(screen.getByText("Reload").closest("button")!);
      snap(container);
      await act(async () => {
        pending.resolve(true);
        await Promise.resolve();
      });
    });

    it("renders the album added toast", async () => {
      vi.mocked(useBrowse).mockReturnValue({
        items: browseAlbums,
        loading: false,
        error: null,
      });
      const { container } = renderPage("/library/add");
      fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
      await act(async () => {
        fireEvent.click(screen.getByText("Reload").closest("button")!);
        await Promise.resolve();
      });
      snap(container);
    });

    it("renders the album start error", async () => {
      vi.mocked(useBrowse).mockReturnValue({
        items: browseAlbums,
        loading: false,
        error: null,
      });
      setState(null, {
        actions: makeActions({ playAlbum: vi.fn().mockResolvedValue(false) }),
      });
      const { container } = renderPage("/library");
      fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
      await act(async () => {
        fireEvent.click(screen.getByText("Reload").closest("button")!);
        await Promise.resolve();
      });
      snap(container);
    });
  });

  describe("Queue", () => {
    it("renders the loading state", () => {
      vi.mocked(useQueue).mockReturnValue({
        queue: [],
        loading: true,
        error: null,
        refresh: vi.fn(),
      });
      const { container } = renderPage("/queue");
      snap(container);
    });

    it("renders the error state", () => {
      vi.mocked(useQueue).mockReturnValue({
        queue: [],
        loading: false,
        error: new Error("offline"),
        refresh: vi.fn(),
      });
      const { container } = renderPage("/queue");
      snap(container);
    });

    it("renders the empty state", () => {
      const { container } = renderPage("/queue");
      snap(container);
    });

    it("renders a populated queue", () => {
      setState({ ...playingState, position: 1 });
      vi.mocked(useQueue).mockReturnValue({
        queue,
        loading: false,
        error: null,
        refresh: vi.fn(),
      });
      const { container } = renderPage("/queue");
      snap(container);
    });

    it("renders the clear confirmation state", () => {
      vi.mocked(useQueue).mockReturnValue({
        queue,
        loading: false,
        error: null,
        refresh: vi.fn(),
      });
      const { container } = renderPage("/queue");
      fireEvent.click(screen.getByRole("button", { name: "Vaciar cola" }));
      snap(container);
    });

    it("renders the clear error toast", async () => {
      vi.mocked(useQueue).mockReturnValue({
        queue,
        loading: false,
        error: null,
        refresh: vi.fn(),
      });
      setState(null, {
        actions: makeActions({ clearQueue: vi.fn().mockResolvedValue(null) }),
      });
      const { container } = renderPage("/queue");
      const clear = screen.getByRole("button", { name: "Vaciar cola" });
      fireEvent.click(clear);
      await act(async () => {
        fireEvent.click(clear);
        await Promise.resolve();
      });
      snap(container);
    });
  });
});
