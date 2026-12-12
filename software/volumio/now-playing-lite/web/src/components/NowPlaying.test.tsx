import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { VolumioActions, VolumioState } from "../lib/types";
import { NowPlaying } from "./NowPlaying";
import { makeActions } from "../../test/utils";

const actions = makeActions();

type NowPlayingProps = {
  state: VolumioState | null;
  error: Error | null;
  elapsed: number;
  duration: number;
  actions: Partial<VolumioActions>;
  favourite: boolean;
  favouriteBusy: boolean;
  onToggleFavourite: () => void;
};

function renderNowPlaying(props: Partial<NowPlayingProps> = {}) {
  const allActions = makeActions(props.actions);
  const utils = render(
    <MemoryRouter>
      <NowPlaying
        state={null}
        error={null}
        elapsed={0}
        duration={0}
        favourite={false}
        favouriteBusy={false}
        onToggleFavourite={vi.fn()}
        {...props}
        actions={allActions}
      />
    </MemoryRouter>,
  );
  return { ...utils, allActions };
}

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
  random: false,
  repeat: false,
  repeatSingle: false,
  position: 0,
  seek: 10000,
  duration: 100,
};

describe("NowPlaying", () => {
  it("renders the empty state with disabled controls", () => {
    renderNowPlaying();
    expect(screen.getByText("Conectando")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nada en reproducción" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reproducir" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pista anterior" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pista siguiente" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Activar reproducción aleatoria" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Activar repetición" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Añadir a favoritos" }),
    ).toBeDisabled();
    expect(screen.getByRole("slider", { name: "Volumen" })).toBeDisabled();
  });

  it("renders a playing track", () => {
    const { container } = renderNowPlaying({ state: playingState });
    expect(screen.getByText("Reproduciendo")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "One" })).toBeInTheDocument();
    expect(screen.getByText("Metallica")).toBeInTheDocument();
    expect(screen.getByText("...And Justice for All")).toBeInTheDocument();
    expect(screen.getByText("FLAC · MPD")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cola" })).toHaveAttribute(
      "href",
      "/queue",
    );
    expect(container.querySelector(".cover")).toHaveClass("has-art");
    expect(container.querySelector(".ambient")).toHaveStyle(
      'background-image: url("http://localhost:3000/albumart/one.jpg")',
    );
  });

  it("renders paused and stopped labels with the play action", () => {
    const paused = renderNowPlaying({
      state: { ...playingState, status: "pause" },
    });
    expect(screen.getByText("En pausa")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reproducir" })).toBeInTheDocument();
    paused.unmount();

    renderNowPlaying({ state: { ...playingState, status: "stop" } });
    expect(screen.getByText("Detenido")).toBeInTheDocument();
  });

  it("shows the error and falls back when the artwork fails", () => {
    const { container } = renderNowPlaying({
      state: { ...playingState, albumart: "/bad.jpg" },
      error: new Error("offline"),
    });
    expect(screen.getByText("Volumio no responde; reintentando…")).toBeInTheDocument();
    fireEvent.error(container.querySelector(".cover img")!);
    expect(container.querySelector(".cover")).not.toHaveClass("has-art");
    expect(container.querySelector(".cover svg")).toBeInTheDocument();
  });

  it("resets the artwork error when the artwork changes", () => {
    const { container, rerender } = renderNowPlaying({ state: playingState });
    fireEvent.error(container.querySelector(".cover img")!);
    expect(container.querySelector(".cover img")).not.toBeInTheDocument();

    const nextState = { ...playingState, albumart: "/other.jpg" };
    rerender(
      <MemoryRouter>
        <NowPlaying
          state={nextState}
          error={null}
          elapsed={0}
          duration={0}
          actions={actions}
          favourite={false}
          onToggleFavourite={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(container.querySelector(".cover img")).toHaveAttribute(
      "src",
      "http://localhost:3000/other.jpg",
    );
  });

  it("calls every transport action", () => {
    const toggle = vi.fn();
    const next = vi.fn();
    const prev = vi.fn();
    renderNowPlaying({
      state: playingState,
      actions: { toggle, next, prev },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    fireEvent.click(screen.getByRole("button", { name: "Pista anterior" }));
    fireEvent.click(screen.getByRole("button", { name: "Pista siguiente" }));
    expect(toggle).toHaveBeenCalled();
    expect(prev).toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });

  it("shows and toggles the favourite heart", () => {
    const onToggleFavourite = vi.fn();
    const { container } = renderNowPlaying({
      state: playingState,
      favourite: true,
      onToggleFavourite,
    });

    const heart = screen.getByRole("button", {
      name: "Quitar de favoritos",
    });
    expect(heart).toHaveClass("favourite-button", "is-active");
    expect(heart).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".favourite-button svg")).toBeInTheDocument();

    fireEvent.click(heart);
    expect(onToggleFavourite).toHaveBeenCalledTimes(1);
  });

  it("disables the heart while the favourite state is updating", () => {
    renderNowPlaying({ state: playingState, favouriteBusy: true });
    expect(
      screen.getByRole("button", { name: "Añadir a favoritos" }),
    ).toBeDisabled();
  });

  it("toggles shuffle and repeat and exposes their pressed state", () => {
    const toggleShuffle = vi.fn();
    const toggleRepeat = vi.fn();
    const { container } = renderNowPlaying({
      state: { ...playingState, random: true, repeat: false },
      actions: { toggleShuffle, toggleRepeat },
    });

    const shuffle = screen.getByRole("button", {
      name: "Desactivar reproducción aleatoria",
    });
    expect(shuffle).toHaveClass("is-active");
    expect(shuffle).toHaveAttribute("aria-pressed", "true");

    const repeat = screen.getByRole("button", { name: "Activar repetición" });
    expect(repeat).not.toHaveClass("is-active");
    expect(repeat).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(shuffle);
    fireEvent.click(repeat);
    expect(toggleShuffle).toHaveBeenCalledTimes(1);
    expect(toggleRepeat).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll(".secondary-button")).toHaveLength(2);
  });

  it("honours disableUiControls and disableVolumeControl", () => {
    const controls = renderNowPlaying({
      state: { ...playingState, disableUiControls: true },
    });
    expect(screen.getByRole("button", { name: "Pausar" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Activar reproducción aleatoria" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Activar repetición" })).toBeDisabled();
    expect(screen.getByRole("slider", { name: "Volumen" })).toBeDisabled();
    controls.unmount();

    renderNowPlaying({
      state: { ...playingState, disableVolumeControl: true },
    });
    expect(screen.getByRole("button", { name: "Pausar" })).toBeEnabled();
    expect(screen.getByRole("slider", { name: "Volumen" })).toBeDisabled();
  });

  it("falls back to volume zero and exposes seek and volume handlers", () => {
    const seek = vi.fn();
    const setVolume = vi.fn();
    const toggleMute = vi.fn();
    renderNowPlaying({
      state: { ...playingState, volume: undefined },
      actions: { seek, setVolume, toggleMute },
    });
    expect(screen.getByRole("slider", { name: "Volumen" })).toHaveValue("0");
    fireEvent.change(screen.getByRole("slider", { name: "Volumen" }), {
      target: { value: "80" },
    });
    fireEvent.pointerUp(screen.getByRole("slider", { name: "Volumen" }));
    expect(setVolume).toHaveBeenCalledWith(80);
    fireEvent.click(screen.getByRole("button", { name: "Silenciar" }));
    expect(toggleMute).toHaveBeenCalled();
  });
});
