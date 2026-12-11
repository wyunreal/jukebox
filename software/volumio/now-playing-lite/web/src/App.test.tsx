import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useVolumio } from "./hooks/useVolumio";
import { useElapsed } from "./hooks/useElapsed";
import { useNavCommands, usePotToast } from "./hooks/useBoxEvents";
import type { PotMessage, VolumioActions, VolumioState } from "./lib/types";
import App from "./App";
import { makeActions } from "../test/utils";

vi.mock("./hooks/useVolumio", () => ({ useVolumio: vi.fn() }));
vi.mock("./hooks/useElapsed", () => ({ useElapsed: vi.fn() }));
vi.mock("./hooks/useBoxEvents", () => ({
  useNavCommands: vi.fn(),
  usePotToast: vi.fn(),
}));
vi.mock("./components/NowPlaying", () => ({
  NowPlaying: ({
    state,
    error,
    actions,
  }: {
    state: VolumioState | null;
    error: Error | null;
    actions: VolumioActions;
  }) => (
    <div data-testid="now-playing">
      {state?.title || "empty"}|{error ? "error" : "ok"}|{actions ? "actions" : ""}
    </div>
  ),
}));
vi.mock("./components/QueueView", () => ({
  QueueView: ({
    state,
    actions,
  }: {
    state: VolumioState | null;
    actions: VolumioActions;
  }) => (
    <div data-testid="queue">
      {state?.position}|{actions ? "actions" : ""}
    </div>
  ),
}));
vi.mock("./components/LibraryView", () => ({
  LibraryView: ({
    state,
    actions,
    mode = "play",
  }: {
    state: VolumioState | null;
    actions: VolumioActions;
    mode?: "play" | "add";
  }) => (
    <div data-testid="library">
      {state?.title || "empty"}|{actions ? "actions" : ""}|{mode}
    </div>
  ),
}));
vi.mock("./components/PotToast", () => ({
  PotToast: ({ message }: { message: PotMessage | null }) => (
    <div data-testid="pot-toast">{message?.type}</div>
  ),
}));

const actions = makeActions();

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="path">{location.pathname}</div>;
}

function renderApp(initialEntry = "/") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <App />
      <LocationProbe />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.mocked(useVolumio).mockReturnValue({
    state: { title: "One", position: 2 },
    error: null,
    refresh: vi.fn(),
    actions,
  });
  vi.mocked(useElapsed).mockReturnValue({ elapsed: 10, duration: 100 });
  vi.mocked(usePotToast).mockReturnValue({ type: "bass" });
  vi.mocked(useNavCommands).mockClear();
});

describe("App", () => {
  it("renders Now Playing at /", () => {
    renderApp("/");
    expect(screen.getByTestId("now-playing")).toHaveTextContent("One|ok|actions");
    expect(screen.getByTestId("pot-toast")).toHaveTextContent("bass");
    expect(screen.getByTestId("path")).toHaveTextContent("/");
    expect(useElapsed).toHaveBeenCalled();
    expect(useNavCommands).toHaveBeenCalledTimes(1);
  });

  it("renders the queue and library routes", () => {
    const queue = renderApp("/queue");
    expect(screen.getByTestId("queue")).toHaveTextContent("2|actions");
    queue.unmount();

    renderApp("/library");
    expect(screen.getByTestId("library")).toHaveTextContent("One|actions|play");
  });

  it("renders the add-to-queue library route", () => {
    renderApp("/library/add");
    expect(screen.getByTestId("library")).toHaveTextContent("One|actions|add");
    expect(screen.getByTestId("path")).toHaveTextContent("/library/add");
  });

  it("redirects unknown paths to Now Playing", () => {
    renderApp("/unknown");
    expect(screen.getByTestId("path")).toHaveTextContent("/");
    expect(screen.getByTestId("now-playing")).toBeInTheDocument();
  });

  it("handles physical navigation commands", () => {
    renderApp("/");
    const onNav = vi.mocked(useNavCommands).mock.calls[0][0];

    act(() => onNav("queue"));
    expect(screen.getByTestId("path")).toHaveTextContent("/queue");

    act(() => onNav("home"));
    expect(screen.getByTestId("path")).toHaveTextContent("/");

    act(() => onNav("toggle"));
    expect(screen.getByTestId("path")).toHaveTextContent("/queue");

    act(() => onNav("toggle"));
    expect(screen.getByTestId("path")).toHaveTextContent("/");

    act(() => onNav("unknown"));
    expect(screen.getByTestId("path")).toHaveTextContent("/");
  });
});
