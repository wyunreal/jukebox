import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlaylistToast } from "./PlaylistToast";

describe("PlaylistToast", () => {
  it("renders nothing without a toast", () => {
    const { container } = render(<PlaylistToast toast={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("confirms the saved playlist name", () => {
    render(<PlaylistToast toast={{ kind: "success", name: "Playlist 7" }} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Playlist «Playlist 7» guardada",
    );
  });

  it("renders save errors", () => {
    render(
      <PlaylistToast
        toast={{ kind: "error", message: "No se pudo guardar la playlist" }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se pudo guardar la playlist",
    );
  });
});
