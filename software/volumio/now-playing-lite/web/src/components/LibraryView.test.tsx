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
