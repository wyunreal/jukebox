import { albumArtUrl } from "../lib/volumio";
import { formatTime } from "../lib/format";
import type { VolumioActions, VolumioState } from "../lib/types";
import {
  Ambient,
  CoverArt,
  HeartIcon,
  HeroHeader,
  IconButton,
  NavLinkButton,
  PlayIcon,
  PauseIcon,
  PreviousIcon,
  NextIcon,
  QueueIcon,
  RepeatIcon,
  Screen,
  SeekBar,
  ShuffleIcon,
  StatusMessage,
  VolumeControl,
} from "../design-system";

function stateLabel(state: VolumioState | null): string {
  if (!state) return "Conectando";
  if (state.status === "play") return "Reproduciendo";
  if (state.status === "pause") return "En pausa";
  return "Detenido";
}

export function NowPlaying({
  state,
  error,
  elapsed,
  duration,
  actions,
  favourite,
  favouriteBusy = false,
  onToggleFavourite,
}: {
  state: VolumioState | null;
  error: Error | null;
  elapsed: number;
  duration: number;
  actions: VolumioActions;
  favourite: boolean;
  favouriteBusy?: boolean;
  onToggleFavourite: () => void;
}) {
  const art = albumArtUrl(state?.albumart);
  const playing = state?.status === "play";
  const shuffle = Boolean(state?.random);
  const repeat = Boolean(state?.repeat);
  const volume = Number.parseInt(String(state?.volume ?? ""), 10) || 0;
  const disableTransport = !state || Boolean(state.disableUiControls);
  const disableVolume = disableTransport || Boolean(state.disableVolumeControl);
  const format = [state?.trackType, state?.service]
    .filter(Boolean)
    .map((value) => String(value).toUpperCase())
    .join(" · ");

  return (
    <Screen layout="now-playing">
      <Ambient art={art} />

      <HeroHeader
        eyebrow={stateLabel(state)}
        actions={
          <>
            <IconButton
              variant="favourite"
              label={
                favourite ? "Quitar de favoritos" : "Añadir a favoritos"
              }
              icon={<HeartIcon />}
              onClick={onToggleFavourite}
              disabled={disableTransport || favouriteBusy}
              pressed={favourite}
            />
            <NavLinkButton to="/library" variant="top" icon={<PlayIcon />}>
              Abrir
            </NavLinkButton>
            <NavLinkButton to="/queue" variant="top" icon={<QueueIcon />}>
              Cola
            </NavLinkButton>
          </>
        }
      />

      <div className="now-main">
        <CoverArt src={art} />

        <div className="track">
          <h1 title={state?.title || ""}>{state?.title || "Nada en reproducción"}</h1>
          {state?.artist ? <p className="artist">{state.artist}</p> : null}
          {state?.album ? <p className="album">{state.album}</p> : null}
          {format ? <p className="format">{format}</p> : null}
          {error ? (
            <StatusMessage variant="offline">
              Volumio no responde; reintentando…
            </StatusMessage>
          ) : null}
        </div>
      </div>

      <footer className="now-bottom">
        <div className="seek-row">
          <span className="time">{formatTime(elapsed)}</span>
          <SeekBar
            elapsed={elapsed}
            duration={duration}
            onSeek={actions.seek}
            disabled={disableTransport}
          />
          <span className="time end">{formatTime(duration)}</span>
        </div>

        <div className="controls-row">
          <div className="secondary-controls">
            <IconButton
              variant="secondary"
              label={
                shuffle
                  ? "Desactivar reproducción aleatoria"
                  : "Activar reproducción aleatoria"
              }
              icon={<ShuffleIcon />}
              onClick={actions.toggleShuffle}
              disabled={disableTransport}
              pressed={shuffle}
            />
            <IconButton
              variant="secondary"
              label={repeat ? "Desactivar repetición" : "Activar repetición"}
              icon={<RepeatIcon />}
              onClick={actions.toggleRepeat}
              disabled={disableTransport}
              pressed={repeat}
            />
          </div>
          <div className="transport">
            <IconButton
              variant="transport"
              label="Pista anterior"
              icon={<PreviousIcon />}
              onClick={actions.prev}
              disabled={disableTransport}
            />
            <IconButton
              variant="primary"
              label={playing ? "Pausar" : "Reproducir"}
              icon={playing ? <PauseIcon /> : <PlayIcon />}
              onClick={actions.toggle}
              disabled={disableTransport}
            />
            <IconButton
              variant="transport"
              label="Pista siguiente"
              icon={<NextIcon />}
              onClick={actions.next}
              disabled={disableTransport}
            />
          </div>
          <VolumeControl
            volume={volume}
            mute={Boolean(state?.mute)}
            disabled={disableVolume}
            onVolume={actions.setVolume}
            onMute={actions.toggleMute}
          />
        </div>
      </footer>
    </Screen>
  );
}
