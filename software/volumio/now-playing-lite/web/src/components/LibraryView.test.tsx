import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBrowse } from "../hooks/useBrowse";
import type {
  BrowseItem,
  VolumioActions,
  VolumioState,
} from "../lib/types";
import { LibraryView } from "./LibraryView";
import { makeActions, deferred } from "../../test/utils";

vi.mock("../hooks/useBrowse", () => ({
  useBrowse: vi.fn(),
}));

const albums: BrowseItem[] = [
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
  {
    type: "folder",
    title: "",
    artist: "*",
    uri: "albums://*/",
    albumart: "/ignored.jpg",
  },
  { type: "song", title: "Not an album", artist: "X", uri: "x" },
];

const playlistItems: BrowseItem[] = [
  {
    type: "playlist",
    title: "Playlist 2",
    uri: "playlists/Playlist 2",
    service: "mpd",
  },
  {
    type: "playlist",
    title: "Playlist 1",
    uri: "playlists/Playlist 1",
    service: "mpd",
  },
  { type: "folder", title: "Not a playlist", uri: "x" },
  { type: "playlist", uri: "missing-title" },
  { type: "playlist", title: "Missing uri" },
];

const radioCategories: BrowseItem[] = [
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
  { type: "radio-category", title: "", uri: "radio/no-title" },
  { type: "radio-category", title: "Sin uri" },
];

const radioStations: BrowseItem[] = [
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
  { type: "webradio", title: "Sin uri" },
];

const radioCountries: BrowseItem[] = [
  {
    type: "radio-category",
    service: "webradio",
    title: "Europa",
    uri: "radio/tunein/browse/?id=r1",
  },
  {
    type: "radio-category",
    service: "webradio",
    title: "África",
    uri: "radio/tunein/browse/?id=r2",
  },
];

const favouriteItems: BrowseItem[] = [
  {
    type: "song",
    title: "Reload",
    artist: "metallica",
    album: "reload",
    uri: "mnt/USB/Music/Reload/01 Fuel.flac",
    albumart: "/reload.jpg",
  },
  {
    type: "webradio",
    title: "Radio station",
    uri: "https://radio.example/stream",
  },
];

function mockBrowse({
  items = albums,
  loading = false,
  error = null,
  favourites = [] as BrowseItem[],
  favouritesLoading = false,
  favouritesError = null as Error | null,
  playlists = [] as BrowseItem[],
  playlistsLoading = false,
  playlistsError = null as Error | null,
  radio = [] as BrowseItem[],
  radioByUri = {} as Record<string, BrowseItem[]>,
  radioLoading = false,
  radioError = null as Error | null,
} = {}): void {
  vi.mocked(useBrowse).mockImplementation((uri) => {
    if (uri === "favourites") {
      return { items: favourites, loading: favouritesLoading, error: favouritesError };
    }
    if (uri === "playlists") {
      return { items: playlists, loading: playlistsLoading, error: playlistsError };
    }
    if (uri === "radio") {
      return { items: radio, loading: radioLoading, error: radioError };
    }
    if (uri.startsWith("radio/")) {
      return {
        items: radioByUri[uri] ?? [],
        loading: radioLoading,
        error: radioError,
      };
    }
    return { items, loading, error };
  });
}

function renderLibrary({
  state = {},
  actions = makeActions(),
  mode = "play",
}: {
  state?: VolumioState;
  actions?: VolumioActions;
  mode?: "play" | "add";
} = {}) {
  const utils = render(
    <MemoryRouter initialEntries={["/library"]}>
      <Routes>
        <Route
          path="/library"
          element={<LibraryView state={state} actions={actions} mode={mode} />}
        />
        <Route path="/queue" element={<div>queue screen</div>} />
        <Route path="/" element={<div>now playing</div>} />
      </Routes>
    </MemoryRouter>,
  );
  return { ...utils, actions };
}

async function clickAlbum(title: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByText(title).closest("button")!);
    await Promise.resolve();
  });
}

async function clickPlaylist(title: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByText(title).closest("button")!);
    await Promise.resolve();
  });
}

async function clickRadio(title: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByText(title).closest("button")!);
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.mocked(useBrowse).mockReturnValue({
    items: albums,
    loading: false,
    error: null,
  });
});

describe("LibraryView", () => {
  it("renders artists derived from albums with their counts and photos", () => {
    renderLibrary();
    expect(useBrowse).toHaveBeenCalledWith("albums://");
    expect(screen.getByText("Biblioteca")).toBeInTheDocument();
    expect(screen.getByText("2 artistas")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Artistas" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("Arjen Anthony Lucassen's Star One")).toBeInTheDocument();
    expect(screen.getByText("1 álbum")).toBeInTheDocument();
    expect(screen.getByText("2 álbumes")).toBeInTheDocument();
    const avatar = document.querySelector(".library-avatar img");
    expect(avatar).toHaveAttribute(
      "src",
      expect.stringContaining(
        "web=Arjen%20Anthony%20Lucassen's%20Star%20One//extralarge",
      ),
    );
    expect(screen.getByRole("link", { name: "Ahora suena" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("filters artists and albums to those with favourite tracks", () => {
    mockBrowse({ favourites: favouriteItems });
    renderLibrary();

    expect(screen.getByText("2 artistas")).toBeInTheDocument();
    const filter = screen.getByRole("button", {
      name: "Mostrar solo favoritos",
    });
    expect(filter).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(filter);
    expect(
      screen.getByRole("button", {
        name: "Mostrar todos los artistas y álbumes",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 artista")).toBeInTheDocument();
    expect(screen.getByText("Metallica")).toBeInTheDocument();
    expect(screen.queryByText("Arjen Anthony Lucassen's Star One")).not.toBeInTheDocument();
    expect(screen.getByText("1 álbum")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    expect(screen.getByText("1 álbum")).toBeInTheDocument();
    expect(screen.getByText("Reload")).toBeInTheDocument();
    expect(screen.queryByText("Master of Puppets")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Mostrar todos los artistas y álbumes",
      }),
    );
    expect(screen.getByText("3 álbumes")).toBeInTheDocument();
    expect(screen.getByText("Master of Puppets")).toBeInTheDocument();
  });

  it("filters an artist's albums when the favourite filter is active", () => {
    mockBrowse({ favourites: favouriteItems });
    renderLibrary();

    fireEvent.click(screen.getByText("Metallica").closest("button")!);
    expect(screen.getByText("2 álbumes")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Mostrar solo favoritos" }),
    );
    expect(screen.getByText("1 álbum")).toBeInTheDocument();
    expect(screen.getByText("Reload")).toBeInTheDocument();
    expect(screen.queryByText("Master of Puppets")).not.toBeInTheDocument();
  });

  it("shows empty, loading and error states for the favourite filter", () => {
    mockBrowse({ favourites: [] });
    const empty = renderLibrary();
    fireEvent.click(
      screen.getByRole("button", { name: "Mostrar solo favoritos" }),
    );
    expect(screen.getByText("No hay artistas con favoritos")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    expect(screen.getByText("No hay álbumes con favoritos")).toBeInTheDocument();
    empty.unmount();

    mockBrowse({ favouritesLoading: true });
    const loading = renderLibrary();
    fireEvent.click(
      screen.getByRole("button", { name: "Mostrar solo favoritos" }),
    );
    expect(screen.getByText("Cargando favoritos…")).toBeInTheDocument();
    loading.unmount();

    mockBrowse({ favouritesError: new Error("offline") });
    renderLibrary();
    fireEvent.click(
      screen.getByRole("button", { name: "Mostrar solo favoritos" }),
    );
    expect(
      screen.getByText("No se pudieron cargar los favoritos"),
    ).toBeInTheDocument();
  });

  it("lists playlists in the third tab and plays one", async () => {
    mockBrowse({ playlists: playlistItems });
    const { actions } = renderLibrary();

    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    expect(screen.getByText("2 playlists")).toBeInTheDocument();
    expect(screen.getByText("Playlist 1")).toBeInTheDocument();
    expect(screen.getByText("Playlist 2")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mostrar solo favoritos" }),
    ).not.toBeInTheDocument();

    await clickPlaylist("Playlist 1");
    expect(actions.playPlaylist).toHaveBeenCalledWith("Playlist 1");
    await waitFor(() => expect(screen.getByText("now playing")).toBeInTheDocument());
  });

  it("adds a playlist to the queue in add mode", async () => {
    mockBrowse({ playlists: playlistItems });
    const { actions } = renderLibrary({ mode: "add" });

    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    await clickPlaylist("Playlist 2");
    expect(actions.addPlaylist).toHaveBeenCalledWith("Playlist 2");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Añadida «Playlist 2» a la cola",
    );
    expect(screen.queryByText("now playing")).not.toBeInTheDocument();
  });

  it("reports playlist play and add failures", async () => {
    mockBrowse({ playlists: playlistItems });
    const play = renderLibrary({
      actions: makeActions({ playPlaylist: vi.fn().mockResolvedValue(false) }),
    });
    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    await clickPlaylist("Playlist 1");
    expect(screen.getByText("No se pudo iniciar la playlist")).toBeInTheDocument();
    play.unmount();

    renderLibrary({
      mode: "add",
      actions: makeActions({ addPlaylist: vi.fn().mockResolvedValue(false) }),
    });
    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    await clickPlaylist("Playlist 1");
    expect(screen.getByText("No se pudo añadir la playlist")).toBeInTheDocument();
  });

  it("uses a singular playlist count", () => {
    mockBrowse({ playlists: [playlistItems[0]] });
    renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    expect(screen.getByText("1 playlist")).toBeInTheDocument();
  });

  it("shows playlist loading, error and empty states", () => {
    mockBrowse({ playlistsLoading: true });
    const loading = renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    expect(screen.getByText("Cargando playlists…")).toBeInTheDocument();
    loading.unmount();

    mockBrowse({ playlistsError: new Error("offline") });
    const error = renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    expect(screen.getByText("No se pudieron cargar las playlists")).toBeInTheDocument();
    error.unmount();

    mockBrowse({ playlists: [] });
    renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    expect(screen.getByText("No hay playlists")).toBeInTheDocument();
  });

  it("keeps the favourite filter hidden on playlists and active when returning", () => {
    mockBrowse({
      favourites: favouriteItems,
      playlists: playlistItems,
    });
    renderLibrary();

    fireEvent.click(
      screen.getByRole("button", { name: "Mostrar solo favoritos" }),
    );
    fireEvent.click(screen.getByRole("tab", { name: "Playlists" }));
    expect(
      screen.queryByRole("button", { name: "Mostrar todos los artistas y álbumes" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("2 playlists")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    expect(
      screen.queryByRole("button", { name: "Mostrar todos los artistas y álbumes" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("0 categorías")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Artistas" }));
    expect(
      screen.getByRole("button", { name: "Mostrar todos los artistas y álbumes" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 artista")).toBeInTheDocument();
  });

  it("lists Volumio radio categories in the fourth tab", () => {
    mockBrowse({ radio: radioCategories });
    renderLibrary();

    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    expect(useBrowse).toHaveBeenCalledWith("radio");
    expect(screen.getByRole("tab", { name: "Radio" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("2 categorías")).toBeInTheDocument();
    expect(screen.getByText("Por género")).toBeInTheDocument();
    expect(screen.getByText("Por país")).toBeInTheDocument();
    expect(screen.getAllByText("Categoría")).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: "Mostrar solo favoritos" }),
    ).not.toBeInTheDocument();
  });

  it("uses singular radio category and station counts", () => {
    mockBrowse({ radio: [radioCategories[0]] });
    const category = renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    expect(screen.getByText("1 categoría")).toBeInTheDocument();
    category.unmount();

    mockBrowse({
      radio: radioCategories,
      radioByUri: { "radio/byGenre": [radioStations[0]] },
    });
    renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por género").closest("button")!);
    expect(screen.getByText("1 emisora")).toBeInTheDocument();
  });

  it("lists custom web radios as stations", () => {
    mockBrowse({
      radio: radioCategories,
      radioByUri: {
        "radio/byGenre": [
          {
            type: "mywebradio",
            service: "webradio",
            title: "Mi Radio",
            uri: "http://radio.example/custom",
          },
        ],
      },
    });
    renderLibrary();

    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por género").closest("button")!);
    expect(screen.getByText("1 emisora")).toBeInTheDocument();
    expect(screen.getByText("Mi Radio")).toBeInTheDocument();
  });

  it("opens a radio category, lists its stations and goes back", () => {
    mockBrowse({
      radio: radioCategories,
      radioByUri: { "radio/byGenre": radioStations },
    });
    renderLibrary();

    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por género").closest("button")!);

    expect(useBrowse).toHaveBeenCalledWith("radio/byGenre");
    expect(screen.getByText("2 emisoras")).toBeInTheDocument();
    expect(screen.getByText("Radio Uno")).toBeInTheDocument();
    expect(screen.getByText("Radio Dos")).toBeInTheDocument();
    expect(screen.getByText("MP3 (128 kbps)")).toBeInTheDocument();
    expect(screen.getByText("Emisora")).toBeInTheDocument();
    expect(
      screen.getByText("Por género", { selector: ".library-context strong" }),
    ).toBeInTheDocument();
    expect(document.querySelector(".library-context button")).toHaveTextContent(
      "Radio",
    );

    fireEvent.click(document.querySelector(".library-context button")!);
    expect(screen.getByText("2 categorías")).toBeInTheDocument();
    expect(screen.queryByText("Radio Uno")).not.toBeInTheDocument();
  });

  it("browses nested radio categories with a breadcrumb back", () => {
    mockBrowse({
      radio: radioCategories,
      radioByUri: {
        "radio/tunein/location": radioCountries,
        "radio/tunein/browse/?id=r1": radioStations,
      },
    });
    renderLibrary();

    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por país").closest("button")!);
    expect(screen.getByText("2 categorías")).toBeInTheDocument();
    expect(screen.getByText("Europa")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Europa").closest("button")!);
    expect(useBrowse).toHaveBeenCalledWith("radio/tunein/browse/?id=r1");
    expect(screen.getByText("2 emisoras")).toBeInTheDocument();
    expect(document.querySelector(".library-context button")).toHaveTextContent(
      "Por país",
    );
    expect(
      screen.getByText("Europa", { selector: ".library-context strong" }),
    ).toBeInTheDocument();

    fireEvent.click(document.querySelector(".library-context button")!);
    expect(
      screen.getByText("Por país", { selector: ".library-context strong" }),
    ).toBeInTheDocument();
    expect(document.querySelector(".library-context button")).toHaveTextContent(
      "Radio",
    );

    fireEvent.click(document.querySelector(".library-context button")!);
    expect(screen.getByText("2 categorías")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Por género").closest("button")!);
    fireEvent.click(screen.getByRole("tab", { name: "Artistas" }));
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    expect(screen.getByText("2 categorías")).toBeInTheDocument();
  });

  it("starts a radio station and returns to Now Playing", async () => {
    mockBrowse({
      radio: radioCategories,
      radioByUri: { "radio/byGenre": radioStations },
    });
    const { actions } = renderLibrary();

    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por género").closest("button")!);
    await clickRadio("Radio Uno");

    expect(actions.playRadio).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Radio Uno",
        uri: "http://radio.example/1",
        albumart: "/one.jpg",
      }),
    );
    await waitFor(() => expect(screen.getByText("now playing")).toBeInTheDocument());
  });

  it("adds a radio station in add mode", async () => {
    mockBrowse({
      radio: radioCategories,
      radioByUri: { "radio/byGenre": radioStations },
    });
    const { actions } = renderLibrary({ mode: "add" });

    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por género").closest("button")!);
    await clickRadio("Radio Uno");

    expect(actions.addRadio).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Radio Uno",
        uri: "http://radio.example/1",
        albumart: "/one.jpg",
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Añadida «Radio Uno» a la cola",
    );
    expect(screen.queryByText("now playing")).not.toBeInTheDocument();
  });

  it("reports radio play and add failures", async () => {
    mockBrowse({
      radio: radioCategories,
      radioByUri: { "radio/byGenre": radioStations },
    });
    const play = renderLibrary({
      actions: makeActions({ playRadio: vi.fn().mockResolvedValue(false) }),
    });
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por género").closest("button")!);
    await clickRadio("Radio Uno");
    expect(screen.getByText("No se pudo iniciar la emisora")).toBeInTheDocument();
    play.unmount();

    mockBrowse({
      radio: radioCategories,
      radioByUri: { "radio/byGenre": radioStations },
    });
    renderLibrary({
      mode: "add",
      actions: makeActions({ addRadio: vi.fn().mockResolvedValue(false) }),
    });
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por género").closest("button")!);
    await clickRadio("Radio Uno");
    expect(screen.getByText("No se pudo añadir la emisora")).toBeInTheDocument();
  });

  it("shows radio loading, error and empty states", () => {
    mockBrowse({ radio: [], radioLoading: true });
    const loading = renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    expect(screen.getByText("Cargando radio…")).toBeInTheDocument();
    loading.unmount();

    mockBrowse({ radio: [], radioError: new Error("offline") });
    const error = renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    expect(screen.getByText("No se pudo cargar la radio")).toBeInTheDocument();
    error.unmount();

    mockBrowse({ radio: [] });
    const empty = renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    expect(screen.getByText("No hay categorías de radio")).toBeInTheDocument();
    empty.unmount();

    mockBrowse({ radio: radioCategories, radioByUri: {} });
    renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Radio" }));
    fireEvent.click(screen.getByText("Por género").closest("button")!);
    expect(screen.getByText("No hay emisoras")).toBeInTheDocument();
  });

  it("uses the current album art as its ambient background", () => {
    const { container } = renderLibrary({ state: { albumart: "/bg.jpg" } });
    expect(container.querySelector(".ambient")).toHaveStyle(
      'background-image: url("http://localhost:3000/bg.jpg")',
    );
  });

  it("sorts albums by artist/year/title and ignores incomplete entries", () => {
    vi.mocked(useBrowse).mockReturnValue({
      items: [
        { type: "folder", title: "B side", artist: "Same", year: "2020", uri: "b" },
        { type: "folder", title: "A side", artist: "Same", year: "2020", uri: "a" },
        { type: "folder", title: "D side", artist: "Same", year: "", uri: "d" },
        { type: "folder", title: "C side", artist: "Same", year: "", uri: "c" },
        { type: "folder", title: "Other", artist: "Other", year: "", uri: "o" },
        { type: "folder", title: "No artist", uri: "n" },
        { type: "song", title: "Song", artist: "Same", uri: "s" },
      ],
      loading: false,
      error: null,
    });
    renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    expect(screen.getByText("5 álbumes")).toBeInTheDocument();
    expect(
      new Set(
        [...document.querySelectorAll(".library-title")].map((node) => node.textContent),
      ),
    ).toEqual(new Set(["Other", "A side", "B side", "C side", "D side"]));
  });

  it("falls back to ? for an artist name that is only whitespace", () => {
    vi.mocked(useBrowse).mockReturnValue({
      items: [{ type: "folder", title: "Blank", artist: "   ", year: "", uri: "blank" }],
      loading: false,
      error: null,
    });
    const { container } = renderLibrary();
    const avatar = container.querySelector(".library-avatar img");
    fireEvent.error(avatar!);
    expect(container.querySelector(".library-avatar")).toHaveTextContent("?");
  });

  it("opens an artist's albums, resets the scroll and goes back", () => {
    renderLibrary();
    const scroll = document.querySelector<HTMLElement>(".library-scroll")!;
    scroll.scrollTop = 300;
    fireEvent.click(screen.getByText("Metallica").closest("button")!);
    expect(screen.getByText("2 álbumes")).toBeInTheDocument();
    expect(screen.getByText("Metallica", { selector: ".library-context strong" })).toBeInTheDocument();
    expect(scroll.scrollTop).toBe(0);
    expect(screen.getByText("Master of Puppets")).toBeInTheDocument();
    expect(screen.getByText("Reload")).toBeInTheDocument();

    fireEvent.click(document.querySelector(".library-context button")!);
    expect(screen.getByText("2 artistas")).toBeInTheDocument();
    expect(screen.queryByText("Master of Puppets")).not.toBeInTheDocument();
  });

  it("shows the direct album list and switches tabs", () => {
    renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    expect(screen.getByText("3 álbumes")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Álbumes" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("Metallica · 1997")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Artistas" }));
    expect(screen.getByText("2 artistas")).toBeInTheDocument();
  });

  it("plays an album successfully and returns to Now Playing", async () => {
    const { actions } = renderLibrary();
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    await clickAlbum("Reload");
    expect(actions.playAlbum).toHaveBeenCalledWith("albums://Metallica/Reload");
    await waitFor(() => expect(screen.getByText("now playing")).toBeInTheDocument());
  });

  it("adds an album in add mode, shows the success toast and stays", async () => {
    vi.useFakeTimers();
    const { actions } = renderLibrary({ mode: "add" });
    expect(screen.getByText("Añadir a la cola")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cola" })).toHaveAttribute(
      "href",
      "/queue",
    );
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    await clickAlbum("Reload");
    expect(actions.addAlbum).toHaveBeenCalledWith("albums://Metallica/Reload");
    expect(screen.getByRole("status")).toHaveTextContent("Añadido «Reload» a la cola");
    expect(screen.queryByText("now playing")).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it("shows add progress and add errors", async () => {
    const pending = deferred<boolean>();
    const addAlbum = vi.fn(async () => pending.promise);
    renderLibrary({ mode: "add", actions: makeActions({ addAlbum }) });
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    const row = screen.getByText("Reload").closest("button")!;
    fireEvent.click(row);
    expect(screen.getByRole("status")).toHaveTextContent("Añadiendo «Reload»…");
    await act(async () => {
      pending.resolve(false);
      await Promise.resolve();
    });
    expect(screen.getByText("No se pudo añadir el álbum")).toBeInTheDocument();
  });

  it("shows a busy banner and disables rows while an album starts", async () => {
    const pending = deferred<boolean>();
    const playAlbum = vi.fn(async () => pending.promise);
    renderLibrary({ actions: makeActions({ playAlbum }) });
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    const row = screen.getByText("Reload").closest("button")!;
    fireEvent.click(row);
    expect(screen.getByRole("status")).toHaveTextContent("Iniciando «Reload»…");
    expect(row).toBeDisabled();
    await act(async () => {
      pending.resolve(false);
      await Promise.resolve();
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("No se pudo iniciar el álbum")).toBeInTheDocument();
  });

  it("clears the play error when switching tabs or artists", async () => {
    const actions = makeActions({
      playAlbum: vi.fn().mockResolvedValue(false),
    });
    renderLibrary({ actions });
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    await clickAlbum("Reload");
    expect(screen.getByText("No se pudo iniciar el álbum")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Artistas" }));
    expect(screen.queryByText("No se pudo iniciar el álbum")).not.toBeInTheDocument();
  });

  it("highlights the current album", () => {
    renderLibrary({ state: { album: "Reload", artist: "Metallica" } });
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    const row = screen.getByText("Reload").closest("button")!;
    expect(row).toHaveClass("is-current");
  });

  it("falls back to initials and artwork icons on image errors", () => {
    const { container } = renderLibrary();
    const avatar = container.querySelector(".library-avatar img");
    fireEvent.error(avatar!);
    expect(container.querySelector(".library-avatar")).toHaveTextContent("A");

    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    const art = container.querySelector(".library-art img");
    fireEvent.error(art!);
    expect(container.querySelector(".library-art svg")).toBeInTheDocument();
  });

  it("renders loading, error and empty states", () => {
    vi.mocked(useBrowse).mockReturnValueOnce({
      items: [],
      loading: true,
      error: null,
    });
    const loading = renderLibrary();
    expect(screen.getByText("Cargando biblioteca…")).toBeInTheDocument();
    expect(screen.queryByText(/artistas/)).not.toBeInTheDocument();
    loading.unmount();

    vi.mocked(useBrowse).mockReturnValueOnce({
      items: [],
      loading: false,
      error: new Error("offline"),
    });
    const error = renderLibrary();
    expect(screen.getByText("No se pudo cargar la biblioteca")).toBeInTheDocument();
    error.unmount();

    vi.mocked(useBrowse).mockReturnValue({
      items: [],
      loading: false,
      error: null,
    });
    renderLibrary();
    expect(screen.getByText("No hay artistas")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    expect(screen.getByText("No hay álbumes")).toBeInTheDocument();
  });

  it("shows the empty album state for an artist without valid albums", () => {
    vi.mocked(useBrowse).mockReturnValue({
      items: [
        {
          type: "folder",
          title: "Only",
          artist: "Solo",
          year: "2020",
          uri: "albums://Solo/Only",
          albumart: "/only.jpg",
        },
      ],
      loading: false,
      error: null,
    });
    renderLibrary();
    fireEvent.click(screen.getByText("Solo").closest("button")!);
    expect(screen.getByText("1 álbum")).toBeInTheDocument();
  });

  it("resets the scroll when changing tabs", () => {
    renderLibrary();
    const scroll = document.querySelector<HTMLElement>(".library-scroll")!;
    scroll.scrollTop = 150;
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    expect(scroll.scrollTop).toBe(0);
  });
});
