import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { albumArtUrl } from "../lib/volumio";
import { formatTime } from "../lib/format";
import type { VolumioActions, VolumioState } from "../lib/types";
import { SeekBar } from "./SeekBar";
import { VolumeControl } from "./VolumeControl";
import {
  MusicIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PreviousIcon,
  QueueIcon,
} from "./Icons";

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
}: {
  state: VolumioState | null;
  error: Error | null;
  elapsed: number;
  duration: number;
  actions: VolumioActions;
}) {
  const art = albumArtUrl(state?.albumart);
  const [artFailed, setArtFailed] = useState(false);
  useEffect(() => setArtFailed(false), [art]);

  const playing = state?.status === "play";
  const volume = Number.parseInt(String(state?.volume ?? ""), 10) || 0;
  const disableTransport = !state || Boolean(state.disableUiControls);
  const disableVolume = disableTransport || Boolean(state.disableVolumeControl);
  const format = [state?.trackType, state?.service]
    .filter(Boolean)
    .map((value) => String(value).toUpperCase())
    .join(" · ");

  return (
    <section className="now-playing">
      <div
        className="ambient"
        style={art ? { backgroundImage: `url("${art}")` } : undefined}
      />

      <header className="now-top">
        <span className="eyebrow">{stateLabel(state)}</span>
        <div className="top-actions">
          <Link className="top-link" to="/library">
            <PlayIcon />
            <span>Abrir</span>
          </Link>
          <Link className="top-link" to="/queue">
            <QueueIcon />
            <span>Cola</span>
          </Link>
        </div>
      </header>

      <div className="now-main">
        <div className={`cover${art && !artFailed ? " has-art" : ""}`}>
          {art && !artFailed ? (
            <img src={art} alt="" draggable="false" onError={() => setArtFailed(true)} />
          ) : (
            <MusicIcon />
          )}
        </div>

        <div className="track">
          <h1 title={state?.title || ""}>{state?.title || "Nada en reproducción"}</h1>
          {state?.artist ? <p className="artist">{state.artist}</p> : null}
          {state?.album ? <p className="album">{state.album}</p> : null}
          {format ? <p className="format">{format}</p> : null}
          {error ? <p className="offline">Volumio no responde; reintentando…</p> : null}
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
          <span className="controls-spacer" aria-hidden="true" />
          <div className="transport">
            <button
              type="button"
              className="icon-button"
              onClick={actions.prev}
              disabled={disableTransport}
              aria-label="Pista anterior"
            >
              <PreviousIcon />
            </button>
            <button
              type="button"
              className="play-button"
              onClick={actions.toggle}
              disabled={disableTransport}
              aria-label={playing ? "Pausar" : "Reproducir"}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={actions.next}
              disabled={disableTransport}
              aria-label="Pista siguiente"
            >
              <NextIcon />
            </button>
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
    </section>
  );
}
