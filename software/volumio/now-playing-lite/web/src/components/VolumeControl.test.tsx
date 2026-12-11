import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VolumeControl } from "./VolumeControl";

function setup(props = {}) {
  const onVolume = vi.fn();
  const onMute = vi.fn();
  const utils = render(
    <VolumeControl
      volume={40}
      mute={false}
      disabled={false}
      onVolume={onVolume}
      onMute={onMute}
      {...props}
    />,
  );
  return { ...utils, onVolume, onMute };
}

describe("VolumeControl", () => {
  it("renders the volume and mute state", () => {
    const { rerender } = setup();
    expect(screen.getByRole("slider", { name: "Volumen" })).toHaveValue("40");
    expect(screen.getByRole("button", { name: "Silenciar" })).toBeInTheDocument();
    rerender(
      <VolumeControl
        volume={40}
        mute
        disabled={false}
        onVolume={vi.fn()}
        onMute={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Activar sonido" })).toBeInTheDocument();
  });

  it("mutes and unmutes", () => {
    const { onMute } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Silenciar" }));
    expect(onMute).toHaveBeenCalledTimes(1);
  });

  it("commits a volume drag on pointer up", () => {
    const { onVolume } = setup();
    const slider = screen.getByRole("slider", { name: "Volumen" });
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: "60" } });
    expect(slider).toHaveValue("60");
    fireEvent.pointerUp(slider);
    expect(onVolume).toHaveBeenCalledWith(60);
  });

  it("commits on key up and blur", () => {
    const { onVolume } = setup();
    const slider = screen.getByRole("slider", { name: "Volumen" });
    fireEvent.change(slider, { target: { value: "70" } });
    fireEvent.keyUp(slider);
    expect(onVolume).toHaveBeenLastCalledWith(70);

    fireEvent.change(slider, { target: { value: "80" } });
    fireEvent.blur(slider);
    expect(onVolume).toHaveBeenLastCalledWith(80);
  });

  it("does not emit when the value did not change", () => {
    const { onVolume } = setup();
    const slider = screen.getByRole("slider", { name: "Volumen" });
    fireEvent.pointerDown(slider);
    fireEvent.pointerUp(slider);
    expect(onVolume).not.toHaveBeenCalled();
  });

  it("syncs external volume changes only when not editing", () => {
    const { rerender } = setup();
    const slider = screen.getByRole("slider", { name: "Volumen" });
    rerender(
      <VolumeControl
        volume={55}
        mute={false}
        disabled={false}
        onVolume={vi.fn()}
        onMute={vi.fn()}
      />,
    );
    expect(slider).toHaveValue("55");

    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: "65" } });
    rerender(
      <VolumeControl
        volume={90}
        mute={false}
        disabled={false}
        onVolume={vi.fn()}
        onMute={vi.fn()}
      />,
    );
    expect(slider).toHaveValue("65");
  });

  it("disables both controls", () => {
    const { onMute, onVolume } = setup({ disabled: true });
    const slider = screen.getByRole("slider", { name: "Volumen" });
    const button = screen.getByRole("button", { name: "Silenciar" });
    expect(slider).toBeDisabled();
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onVolume).not.toHaveBeenCalled();
    expect(onMute).not.toHaveBeenCalled();
  });
});
