import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useQueue } from "../hooks/useQueue";
import type { QueueItem, VolumioActions, VolumioState } from "../lib/types";
import { QueueView } from "./QueueView";
import { makeActions } from "../../test/utils";

vi.mock("../hooks/useQueue", () => ({
  useQueue: vi.fn(),
}));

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

function renderQueue({
  state = { position: 0 },
  actions = makeActions(),
}: {
  state?: VolumioState | null;
  actions?: VolumioActions;
} = {}) {
  const utils = render(
    <MemoryRouter>
      <QueueView state={state} actions={actions} />
    </MemoryRouter>,
  );
  return { ...utils, actions };
}

beforeEach(() => {
  vi.mocked(useQueue).mockReturnValue({
    queue: [],
    loading: false,
    error: null,
    refresh: vi.fn(),
  });
});

describe("QueueView", () => {
  it("renders loading, error and empty states", () => {
    vi.mocked(useQueue).mockReturnValueOnce({
      queue: [],
      loading: true,
      error: null,
      refresh: vi.fn(),
    });
    const loading = renderQueue();
    expect(screen.getByText("Cargando cola…")).toBeInTheDocument();
    loading.unmount();

    vi.mocked(useQueue).mockReturnValueOnce({
      queue: [],
      loading: false,
      error: new Error("offline"),
      refresh: vi.fn(),
    });
    const error = renderQueue();
    expect(screen.getByText("No se pudo cargar la cola")).toBeInTheDocument();
    error.unmount();

    renderQueue();
    expect(screen.getByText("La cola está vacía")).toBeInTheDocument();
    expect(screen.getByText("Cola")).toBeInTheDocument();
  });

  it("renders the queue, highlights the current row and plays a row", () => {
    vi.mocked(useQueue).mockReturnValue({
      queue,
      loading: false,
      error: null,
      refresh: vi.fn(),
    });
    const playAt = vi.fn();
    const { container } = renderQueue({ state: { position: 1 }, actions: makeActions({ playAt }) });
    expect(screen.getByText("2 pistas")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /desde la cola/ })).toHaveLength(2);
    const rows = container.querySelectorAll(".queue-row");
    expect(rows[0]).not.toHaveClass("is-current");
    expect(rows[1]).toHaveClass("is-current");
    expect(rows[1]).toHaveAttribute("aria-current", "true");
    expect(screen.getByText("One")).toBeInTheDocument();
    expect(screen.getAllByText("Metallica · Justice")).toHaveLength(2);
    expect(screen.getByText("1:40")).toBeInTheDocument();

    fireEvent.click(rows[0]);
    expect(playAt).toHaveBeenCalledWith(0);
  });

  it("uses the current album art as its ambient background", () => {
    vi.mocked(useQueue).mockReturnValue({
      queue,
      loading: false,
      error: null,
      refresh: vi.fn(),
    });
    const { container } = renderQueue({
      state: { position: 0, albumart: "/cover.jpg" },
    });
    expect(container.querySelector(".ambient")).toHaveStyle(
      'background-image: url("http://localhost:3000/cover.jpg")',
    );
  });

  it("uses fallbacks for an item without name, title, uri, artist or duration", () => {
    vi.mocked(useQueue).mockReturnValue({
      queue: [{}, { name: "No URI" }],
      loading: false,
      error: null,
      refresh: vi.fn(),
    });
    renderQueue({ state: { position: 0 } });
    expect(screen.getByText("Pista")).toBeInTheDocument();
    expect(screen.getByText("No URI")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reproducir pista desde la cola" })).toBeInTheDocument();
    expect(document.querySelector(".queue-duration")).toHaveTextContent("");
    expect(document.querySelector(".queue-subtitle")).not.toBeInTheDocument();
  });

  it("uses singular counts and falls back for missing metadata", () => {
    vi.mocked(useQueue).mockReturnValue({
      queue: [{ uri: "solo", title: "Solo" }],
      loading: false,
      error: null,
      refresh: vi.fn(),
    });
    renderQueue({ state: { position: 0 } });
    expect(screen.getByText("1 pista")).toBeInTheDocument();
    expect(screen.getByText("Solo")).toBeInTheDocument();
    expect(screen.queryByText("Pista")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Solo/ })).toHaveClass("is-current");
  });

  it("falls back to a placeholder when artwork fails and handles no current row", () => {
    vi.mocked(useQueue).mockReturnValue({
      queue,
      loading: false,
      error: null,
      refresh: vi.fn(),
    });
    const { container } = renderQueue({ state: null });
    const firstArt = container.querySelectorAll<HTMLElement>(".queue-art")[0];
    fireEvent.error(firstArt.querySelector("img")!);
    expect(firstArt.querySelector("img")).not.toBeInTheDocument();
    expect(firstArt.querySelector("svg")).toBeInTheDocument();
    expect(container.querySelector(".queue-row")).not.toHaveClass("is-current");
  });

  it("scrolls the current row into view when the queue changes", () => {
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
    vi.mocked(useQueue).mockReturnValue({
      queue,
      loading: false,
      error: null,
      refresh: vi.fn(),
    });
    const { rerender } = renderQueue({ state: { position: 0 } });
    expect(scrollIntoView).toHaveBeenCalled();
    rerender(
      <MemoryRouter>
        <QueueView state={{ position: 1 }} actions={makeActions()} />
      </MemoryRouter>,
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });
});
