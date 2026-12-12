import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import {
  Ambient,
  ArtistAvatar,
  ContextButton,
  CoverArt,
  HeaderActions,
  HeroHeader,
  IconButton,
  IconLink,
  LibraryRow,
  MetaText,
  NavLinkButton,
  PotToast,
  QueueRow,
  RowArtwork,
  RowText,
  Screen,
  ScreenHeader,
  StatusMessage,
  Tabs,
  Toast,
} from "./index";
import { BackIcon, ChevronRightIcon, MusicIcon, PlusIcon } from "./Icons";

describe("design system primitives", () => {
  it("renders screen layouts, ambient art and both header variants", () => {
    const { container } = render(
      <MemoryRouter>
        <Screen layout="now-playing">
          <Ambient art="http://localhost:3000/a.jpg" />
          <HeroHeader
            eyebrow="Reproduciendo"
            actions={
              <>
                <MetaText>50</MetaText>
                <NavLinkButton to="/library" variant="top" icon={<MusicIcon />}>
                  Abrir
                </NavLinkButton>
              </>
            }
          />
        </Screen>
      </MemoryRouter>,
    );

    expect(container.querySelector("section")).toHaveClass("now-playing");
    expect(container.querySelector("section")).not.toHaveAttribute("aria-label");
    expect(container.querySelector(".ambient")).toHaveStyle(
      'background-image: url("http://localhost:3000/a.jpg")',
    );
    expect(screen.getByText("Reproduciendo")).toHaveClass("eyebrow");
    expect(screen.getByText("50")).toHaveClass("top-count");
    expect(screen.getByRole("link", { name: "Abrir" })).toHaveClass("top-link");

    const screenView = render(
      <MemoryRouter>
        <Screen layout="library" label="Biblioteca">
          <Ambient />
          <ScreenHeader
            left={
              <NavLinkButton to="/" variant="back" icon={<BackIcon />}>
                Ahora suena
              </NavLinkButton>
            }
            title="Biblioteca"
            right={<MetaText>3 álbumes</MetaText>}
          />
        </Screen>
      </MemoryRouter>,
    );
    expect(screenView.container.querySelector("section")).toHaveClass(
      "screen-view",
      "library-view",
    );
    expect(screenView.container.querySelector("section")).toHaveAttribute(
      "aria-label",
      "Biblioteca",
    );
    expect(screenView.container.querySelector(".ambient")).not.toHaveAttribute(
      "style",
    );
    expect(screen.getByRole("link", { name: "Ahora suena" })).toHaveClass(
      "back-button",
    );
    expect(screen.getByText("Biblioteca", { selector: ".screen-heading" })).toBeInTheDocument();
  });

  it("renders a queue screen and header actions", () => {
    const { container } = render(
      <MemoryRouter>
        <Screen layout="queue" label="Cola">
          <ScreenHeader
            left={<span>left</span>}
            title="Cola"
            right={
              <HeaderActions>
                <span>actions</span>
              </HeaderActions>
            }
          />
        </Screen>
      </MemoryRouter>,
    );
    expect(container.querySelector("section")).toHaveClass(
      "screen-view",
      "queue-view",
    );
    expect(container.querySelector(".queue-header-actions")).toHaveTextContent(
      "actions",
    );
  });

  it("renders navigation links and context buttons", () => {
    const onClick = vi.fn();
    render(
      <MemoryRouter>
        <ContextButton icon={<BackIcon />} onClick={onClick}>
          Artistas
        </ContextButton>
        <IconLink
          to="/library/add"
          label="Añadir álbum"
          title="Añadir álbum a la cola"
          icon={<PlusIcon />}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Artistas" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Artistas" })).not.toHaveAttribute(
      "class",
    );

    const link = screen.getByRole("link", { name: "Añadir álbum" });
    expect(link).toHaveAttribute("href", "/library/add");
    expect(link).toHaveClass("queue-icon-action", "queue-icon-add");
    expect(link).toHaveAttribute("title", "Añadir álbum a la cola");
  });

  it("renders every icon button variant with its state", () => {
    const actions = {
      transport: vi.fn(),
      secondary: vi.fn(),
      active: vi.fn(),
      favourite: vi.fn(),
      mute: vi.fn(),
      primary: vi.fn(),
      danger: vi.fn(),
      confirm: vi.fn(),
    };
    render(
      <>
        <IconButton
          variant="transport"
          label="Transporte"
          icon={<MusicIcon />}
          onClick={actions.transport}
        />
        <IconButton
          variant="secondary"
          label="Aleatorio"
          icon={<MusicIcon />}
          onClick={actions.secondary}
          pressed={false}
        />
        <IconButton
          variant="secondary"
          label="Repetir"
          icon={<MusicIcon />}
          onClick={actions.active}
          pressed
        />
        <IconButton
          variant="favourite"
          label="Favorito"
          icon={<MusicIcon />}
          onClick={actions.favourite}
          pressed
        />
        <IconButton
          variant="mute"
          label="Silenciar"
          icon={<MusicIcon />}
          onClick={actions.mute}
          disabled
        />
        <IconButton
          variant="primary"
          label="Reproducir"
          title="Play"
          icon={<MusicIcon />}
          onClick={actions.primary}
        />
        <IconButton
          variant="danger"
          label="Vaciar cola"
          title="Vaciar cola"
          icon={<MusicIcon />}
          onClick={actions.danger}
          confirming={false}
        />
        <IconButton
          variant="danger"
          label="Confirmar"
          title="Pulsa otra vez"
          icon={<MusicIcon />}
          onClick={actions.confirm}
          confirming
        />
      </>,
    );

    expect(screen.getByRole("button", { name: "Transporte" })).toHaveClass(
      "icon-button",
    );
    expect(screen.getByRole("button", { name: "Aleatorio" })).toHaveClass(
      "secondary-button",
    );
    expect(screen.getByRole("button", { name: "Aleatorio" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("button", { name: "Repetir" })).toHaveClass(
      "is-active",
    );
    expect(screen.getByRole("button", { name: "Repetir" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Favorito" })).toHaveClass(
      "favourite-button",
      "is-active",
    );
    expect(screen.getByRole("button", { name: "Favorito" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Silenciar" })).toHaveClass(
      "icon-button",
      "mute-button",
    );
    expect(screen.getByRole("button", { name: "Silenciar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reproducir" })).toHaveClass(
      "play-button",
    );
    expect(screen.getByRole("button", { name: "Reproducir" })).toHaveAttribute(
      "title",
      "Play",
    );
    expect(screen.getByRole("button", { name: "Vaciar cola" })).toHaveClass(
      "queue-icon-action",
      "queue-icon-clear",
    );
    expect(screen.getByRole("button", { name: "Confirmar" })).toHaveClass(
      "is-confirming",
    );

    for (const button of screen.getAllByRole("button")) {
      if (!button.hasAttribute("disabled")) fireEvent.click(button);
    }
    expect(actions.transport).toHaveBeenCalledTimes(1);
    expect(actions.secondary).toHaveBeenCalledTimes(1);
    expect(actions.active).toHaveBeenCalledTimes(1);
    expect(actions.favourite).toHaveBeenCalledTimes(1);
    expect(actions.mute).not.toHaveBeenCalled();
    expect(actions.primary).toHaveBeenCalledTimes(1);
    expect(actions.danger).toHaveBeenCalledTimes(1);
    expect(actions.confirm).toHaveBeenCalledTimes(1);
  });

  it("falls back from cover and row artwork when an image fails", () => {
    const cover = render(<CoverArt src="http://localhost:3000/cover.jpg" />);
    expect(cover.container.querySelector(".cover")).toHaveClass("has-art");
    fireEvent.error(cover.container.querySelector(".cover img")!);
    expect(cover.container.querySelector(".cover")).not.toHaveClass("has-art");
    expect(cover.container.querySelector(".cover svg")).toBeInTheDocument();
    cover.rerender(<CoverArt src="http://localhost:3000/next.jpg" />);
    expect(cover.container.querySelector(".cover img")).toHaveAttribute(
      "src",
      "http://localhost:3000/next.jpg",
    );
    cover.unmount();

    const art = render(
      <RowArtwork variant="library" src="http://localhost:3000/art.jpg" />,
    );
    expect(art.container.querySelector(".library-art img")).toBeInTheDocument();
    fireEvent.error(art.container.querySelector(".library-art img")!);
    expect(art.container.querySelector(".library-art svg")).toBeInTheDocument();
    art.unmount();

    const queue = render(
      <RowArtwork variant="queue" src="http://localhost:3000/queue.jpg" current />,
    );
    expect(queue.container.querySelector(".queue-art-playing")).toBeInTheDocument();
    fireEvent.error(queue.container.querySelector(".queue-art img")!);
    expect(queue.container.querySelector(".queue-art svg")).toBeInTheDocument();
    expect(queue.container.querySelector(".queue-art-playing")).toBeInTheDocument();
  });

  it("renders artist avatars with initials and images", () => {
    const avatar = render(
      <ArtistAvatar name="Metallica" src="http://localhost:3000/artist.jpg" />,
    );
    expect(avatar.container.querySelector(".library-avatar img")).toHaveAttribute(
      "src",
      "http://localhost:3000/artist.jpg",
    );
    fireEvent.error(avatar.container.querySelector(".library-avatar img")!);
    expect(avatar.container.querySelector(".library-avatar")).toHaveTextContent(
      "M",
    );
    avatar.rerender(<ArtistAvatar name="   " src="" />);
    expect(avatar.container.querySelector(".library-avatar")).toHaveTextContent(
      "?",
    );
  });

  it("renders library and queue rows with their actions and state", () => {
    const libraryClick = vi.fn();
    const queueClick = vi.fn();
    const queueRef = createRef<HTMLButtonElement>();
    render(
      <>
        <LibraryRow
          media={<span>art</span>}
          title="Reload"
          subtitle="Metallica · 1997"
          action={<ChevronRightIcon />}
          current
          disabled
          onClick={libraryClick}
        />
        <QueueRow
          index={2}
          media={<span>queue art</span>}
          title="One"
          duration="1:40"
          current
          label="Reproducir One desde la cola"
          onClick={queueClick}
          buttonRef={queueRef}
        />
      </>,
    );

    const library = screen.getByText("Reload").closest("button")!;
    expect(library).toHaveClass("library-row", "is-current");
    expect(library).toBeDisabled();
    expect(library).toHaveTextContent("Metallica · 1997");
    expect(library.querySelector(".library-action svg")).toBeInTheDocument();

    const queueRow = screen.getByRole("button", {
      name: "Reproducir One desde la cola",
    });
    expect(queueRow).toHaveClass("queue-row", "is-current");
    expect(queueRow).toHaveAttribute("aria-current", "true");
    expect(queueRef.current).toBe(queueRow);
    expect(queueRow).toHaveTextContent("2");
    expect(queueRow).toHaveTextContent("1:40");

    fireEvent.click(queueRow);
    expect(queueClick).toHaveBeenCalledTimes(1);
    expect(libraryClick).not.toHaveBeenCalled();
  });

  it("renders text without a subtitle and tabs with a controlled value", () => {
    const onChange = vi.fn();
    const { container } = render(
      <>
        <RowText variant="queue" title="Only title" />
        <Tabs
          label="Modo"
          value="artists"
          options={[
            { value: "artists", label: "Artistas" },
            { value: "albums", label: "Álbumes" },
          ]}
          onChange={onChange}
        />
      </>,
    );

    expect(container.querySelector(".queue-text")).toHaveTextContent("Only title");
    expect(container.querySelector(".queue-subtitle")).not.toBeInTheDocument();
    expect(container.querySelector(".tabs")).toHaveAttribute("role", "tablist");
    expect(screen.getByRole("tab", { name: "Artistas" })).toHaveClass(
      "tab",
      "is-active",
    );
    expect(screen.getByRole("tab", { name: "Álbumes" })).toHaveClass("tab");
    expect(container.querySelector(".tab-indicator")).toHaveStyle({
      width: "50%",
      transform: "translateX(0%)",
    });
    fireEvent.click(screen.getByRole("tab", { name: "Álbumes" }));
    expect(onChange).toHaveBeenCalledWith("albums");
  });

  it("moves the selected tab with the keyboard", () => {
    const onChange = vi.fn();
    const options = [
      { value: "artists", label: "Artistas" },
      { value: "albums", label: "Álbumes" },
      { value: "playlists", label: "Playlists" },
    ] as const;
    const { rerender } = render(
      <Tabs
        label="Modo"
        value="albums"
        options={[...options]}
        onChange={onChange}
      />,
    );

    const artists = screen.getByRole("tab", { name: "Artistas" });
    const albums = screen.getByRole("tab", { name: "Álbumes" });
    const playlists = screen.getByRole("tab", { name: "Playlists" });
    expect(albums).toHaveAttribute("tabindex", "0");
    expect(artists).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(albums, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("playlists");
    expect(playlists).toHaveFocus();

    fireEvent.keyDown(albums, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("artists");
    expect(artists).toHaveFocus();

    fireEvent.keyDown(albums, { key: "Home" });
    expect(onChange).toHaveBeenLastCalledWith("artists");

    fireEvent.keyDown(albums, { key: "End" });
    expect(onChange).toHaveBeenLastCalledWith("playlists");

    onChange.mockClear();
    fireEvent.keyDown(albums, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();

    rerender(
      <Tabs
        label="Modo"
        value="playlists"
        options={[...options]}
        onChange={onChange}
      />,
    );
    fireEvent.keyDown(playlists, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("artists");

    rerender(
      <Tabs
        label="Modo"
        value="artists"
        options={[...options]}
        onChange={onChange}
      />,
    );
    fireEvent.keyDown(artists, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("playlists");
  });

  it("renders status messages and floating toasts", () => {
    const { container } = render(
      <>
        <StatusMessage variant="library">Cargando biblioteca</StatusMessage>
        <StatusMessage variant="queue">Cola vacía</StatusMessage>
        <StatusMessage variant="library-error">No se pudo</StatusMessage>
        <StatusMessage variant="offline">Sin conexión</StatusMessage>
        <Toast variant="library-busy">Iniciando</Toast>
        <Toast variant="library-success">Añadido</Toast>
        <Toast variant="queue-error">No se pudo vaciar</Toast>
        <Toast variant="playlist-success">Playlist guardada</Toast>
        <Toast variant="playlist-error">No se pudo guardar</Toast>
      </>,
    );

    expect(container.querySelector(".library-status")).toHaveTextContent(
      "Cargando biblioteca",
    );
    expect(container.querySelector(".queue-status")).toHaveTextContent(
      "Cola vacía",
    );
    expect(container.querySelector(".library-error")).toHaveTextContent(
      "No se pudo",
    );
    expect(container.querySelector(".offline")).toHaveTextContent("Sin conexión");
    expect(screen.getByText("Iniciando")).toHaveAttribute("role", "status");
    expect(screen.getByText("Añadido")).toHaveAttribute("role", "status");
    expect(screen.getByText("No se pudo vaciar")).toHaveAttribute("role", "alert");
    expect(screen.getByText("Playlist guardada")).toHaveClass("playlist-toast");
    expect(screen.getByText("Playlist guardada")).toHaveAttribute(
      "role",
      "status",
    );
    expect(screen.getByText("No se pudo guardar")).toHaveClass(
      "playlist-toast",
      "is-error",
    );
    expect(screen.getByText("No se pudo guardar")).toHaveAttribute(
      "role",
      "alert",
    );
  });

  it("renders pot toast content or nothing", () => {
    const empty = render(<PotToast content={null} />);
    expect(empty.container).toBeEmptyDOMElement();
    empty.unmount();

    const plain = render(
      <PotToast content={{ label: "Balance", value: "L 40", unit: "" }} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("BalanceL 40");
    expect(plain.container.querySelector("small")).not.toBeInTheDocument();
    plain.unmount();

    render(
      <PotToast content={{ label: "Graves", value: "+1.3", unit: "dB" }} />,
    );
    expect(screen.getByText("dB")).toBeInTheDocument();
  });
});
