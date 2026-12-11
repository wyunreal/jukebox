import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { albumArtUrl } from "../lib/volumio";
import { formatTime } from "../lib/format";
import { useQueue } from "../hooks/useQueue";
import type { VolumioActions, VolumioState } from "../lib/types";
import { ScrollPager } from "./ScrollPager";
import { BackIcon, MusicIcon, PlayIcon, PlusIcon, TrashIcon } from "./Icons";

function QueueArt({ path, current }: { path?: string; current: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = albumArtUrl(path);

  useEffect(() => setFailed(false), [src]);

  return (
    <span className="queue-art">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          onError={() => setFailed(true)}
        />
      ) : (
        <MusicIcon />
      )}
      {current ? (
        <span className="queue-art-playing">
          <PlayIcon />
        </span>
      ) : null}
    </span>
  );
}

export function QueueView({
  state,
  actions,
}: {
  state: VolumioState | null;
  actions: VolumioActions;
}) {
  const { queue, loading, error, refresh } = useQueue();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const currentRef = useRef<HTMLButtonElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [actionError, setActionError] = useState("");
  const current =
    typeof state?.position === "number" && Number.isInteger(state.position)
      ? state.position
      : -1;
  const ambient = albumArtUrl(state?.albumart);
  const hasQueue = queue.length > 0;

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "center" });
  }, [hasQueue, current]);

  useEffect(() => {
    if (!confirmClear) return undefined;
    const timer = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  async function handleClearQueue(): Promise<void> {
    if (!confirmClear) {
      setConfirmClear(true);
      setActionError("");
      return;
    }
    setConfirmClear(false);
    const response = await actions.clearQueue();
    if (!response) {
      setActionError("No se pudo vaciar la cola");
      return;
    }
    await refresh();
  }

  return (
    <section className="screen-view queue-view" aria-label="Cola de reproducción">
      <div
        className="ambient"
        style={ambient ? { backgroundImage: `url("${ambient}")` } : undefined}
      />

      <header className="screen-top">
        <Link to="/" className="back-button">
          <BackIcon />
          <span>Ahora suena</span>
        </Link>
        <span className="screen-heading">Cola</span>
        <div className="queue-header-actions">
          <Link
            to="/library/add"
            className="queue-icon-action queue-icon-add"
            aria-label="Añadir álbum a la cola"
            title="Añadir álbum"
          >
            <PlusIcon />
          </Link>
          <button
            type="button"
            className={`queue-icon-action queue-icon-clear${confirmClear ? " is-confirming" : ""}`}
            onClick={() => void handleClearQueue()}
            disabled={queue.length === 0}
            aria-label={confirmClear ? "Confirmar vaciado de la cola" : "Vaciar cola"}
            title={confirmClear ? "Pulsa otra vez para vaciar" : "Vaciar cola"}
          >
            <TrashIcon />
          </button>
        </div>
      </header>

      <div className="screen-content">
        <div className="queue-body" ref={scrollRef}>
          {loading && queue.length === 0 ? (
            <p className="queue-status">Cargando cola…</p>
          ) : null}
          {!loading && error && queue.length === 0 ? (
            <p className="queue-status">No se pudo cargar la cola</p>
          ) : null}
          {!loading && !error && queue.length === 0 ? (
            <p className="queue-status">La cola está vacía</p>
          ) : null}

          {queue.length > 0 ? (
            <div className="queue-list">
              {queue.map((item, index) => {
                const isCurrent = index === current;
                const subtitle = [item.artist, item.album]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <button
                    key={`${item.uri || item.name || "track"}-${index}`}
                    type="button"
                    ref={isCurrent ? currentRef : null}
                    className={`queue-row${isCurrent ? " is-current" : ""}`}
                    onClick={() => actions.playAt(index)}
                    aria-current={isCurrent ? "true" : undefined}
                    aria-label={`Reproducir ${item.name || item.title || "pista"} desde la cola`}
                  >
                    <span className="queue-number">{index + 1}</span>
                    <QueueArt path={item.albumart} current={isCurrent} />
                    <span className="queue-text">
                      <span className="queue-title">
                        {item.name || item.title || "Pista"}
                      </span>
                      {subtitle ? (
                        <span className="queue-subtitle">{subtitle}</span>
                      ) : null}
                    </span>
                    <span className="queue-duration">
                      {item.duration ? formatTime(item.duration) : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        <ScrollPager
          targetRef={scrollRef}
          revision={`${queue.length}:${current}:${loading}:${Boolean(error)}`}
        />
      </div>

      {actionError ? (
        <div className="queue-toast" role="alert">
          {actionError}
        </div>
      ) : null}
    </section>
  );
}
