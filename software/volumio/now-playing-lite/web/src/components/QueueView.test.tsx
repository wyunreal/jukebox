import { act, fireEvent, render, screen } from "@testing-library/react";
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
    expect(screen.getByText("Solo")).toBeInTheDocument();
    expect(screen.queryByText("Pista")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Solo/ })).toHaveClass("is-current");
  });

  it("offers icon actions to add an album and clear the queue", async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const clearQueue = vi.fn().mockResolvedValue({} as Response);
    vi.mocked(useQueue).mockReturnValue({
      queue,
      loading: false,
      error: null,
      refresh,
    });
    renderQueue({ state: { position: 0 }, actions: makeActions({ clearQueue }) });

    const add = screen.getByRole("link", { name: "Añadir álbum a la cola" });
    expect(add).toHaveAttribute("href", "/library/add");
    expect(add).toHaveClass("queue-icon-add");

    const clear = screen.getByRole("button", { name: "Vaciar cola" });
    expect(clear).toHaveClass("queue-icon-clear");
    expect(clear).toBeEnabled();
    fireEvent.click(clear);
    expect(screen.getByRole("button", { name: "Confirmar vaciado de la cola" })).toHaveClass(
      "is-confirming",
    );
    expect(clearQueue).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(clear);
      await Promise.resolve();
    });
    expect(clearQueue).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Vaciar cola" })).not.toHaveClass(
      "is-confirming",
    );
  });

  it("disables clear for an empty queue", () => {
    renderQueue();
    expect(screen.getByRole("button", { name: "Vaciar cola" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Añadir álbum a la cola" })).toBeEnabled();
  });

  it("shows an error when clearing fails", async () => {
    const refresh = vi.fn().mockResolvedValue(undefined);
    const clearQueue = vi.fn().mockResolvedValue(null);
    vi.mocked(useQueue).mockReturnValue({
      queue,
      loading: false,
      error: null,
      refresh,
    });
    renderQueue({ state: { position: 0 }, actions: makeActions({ clearQueue }) });
    const clear = screen.getByRole("button", { name: "Vaciar cola" });
    fireEvent.click(clear);
    await act(async () => {
      fireEvent.click(clear);
      await Promise.resolve();
    });
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo vaciar la cola");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("resets the clear confirmation after a few seconds", () => {
    vi.useFakeTimers();
    vi.mocked(useQueue).mockReturnValue({
      queue,
      loading: false,
      error: null,
      refresh: vi.fn(),
    });
    renderQueue({ state: { position: 0 } });
    fireEvent.click(screen.getByRole("button", { name: "Vaciar cola" }));
    expect(screen.getByRole("button", { name: "Confirmar vaciado de la cola" })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.getByRole("button", { name: "Vaciar cola" })).toBeInTheDocument();
    vi.useRealTimers();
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
