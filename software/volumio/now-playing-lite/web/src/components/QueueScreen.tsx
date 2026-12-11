import type { MutableRefObject } from "react";
import { albumArtUrl } from "../lib/volumio";
import { formatTime } from "../lib/format";
import type { QueueItem, VolumioState } from "../lib/types";
import {
  Ambient,
  BackIcon,
  HeaderActions,
  IconButton,
  IconLink,
  NavLinkButton,
  PlusIcon,
  QueueRow,
  RowArtwork,
  Screen,
  ScreenHeader,
  ScrollPager,
  StatusMessage,
  Toast,
  TrashIcon,
} from "../design-system";

export interface QueueScreenProps {
  state: VolumioState | null;
  queue: QueueItem[];
  loading: boolean;
  error: Error | null;
  current: number;
  confirmClear: boolean;
  actionError: string;
  scrollRef: MutableRefObject<HTMLDivElement | null>;
  currentRef: MutableRefObject<HTMLButtonElement | null>;
  onPlayAt: (index: number) => void;
  onClear: () => void;
}

export function QueueScreen({
  state,
  queue,
  loading,
  error,
  current,
  confirmClear,
  actionError,
  scrollRef,
  currentRef,
  onPlayAt,
  onClear,
}: QueueScreenProps) {
  return (
    <Screen layout="queue" label="Cola de reproducción">
      <Ambient art={albumArtUrl(state?.albumart)} />

      <ScreenHeader
        left={
          <NavLinkButton to="/" variant="back" icon={<BackIcon />}>
            Ahora suena
          </NavLinkButton>
        }
        title="Cola"
        right={
          <HeaderActions>
            <IconLink
              to="/library/add"
              label="Añadir álbum a la cola"
              title="Añadir álbum"
              icon={<PlusIcon />}
            />
            <IconButton
              variant="danger"
              label={confirmClear ? "Confirmar vaciado de la cola" : "Vaciar cola"}
              title={confirmClear ? "Pulsa otra vez para vaciar" : "Vaciar cola"}
              icon={<TrashIcon />}
              onClick={onClear}
              disabled={queue.length === 0}
              confirming={confirmClear}
            />
          </HeaderActions>
        }
      />

      <div className="screen-content">
        <div
          className="queue-body"
          ref={(node) => {
            scrollRef.current = node;
          }}
        >
          {loading && queue.length === 0 ? (
            <StatusMessage variant="queue">Cargando cola…</StatusMessage>
          ) : null}
          {!loading && error && queue.length === 0 ? (
            <StatusMessage variant="queue">No se pudo cargar la cola</StatusMessage>
          ) : null}
          {!loading && !error && queue.length === 0 ? (
            <StatusMessage variant="queue">La cola está vacía</StatusMessage>
          ) : null}

          {queue.length > 0 ? (
            <div className="queue-list">
              {queue.map((item, index) => {
                const isCurrent = index === current;
                const subtitle = [item.artist, item.album]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <QueueRow
                    key={`${item.uri || item.name || "track"}-${index}`}
                    index={index + 1}
                    media={
                      <RowArtwork
                        variant="queue"
                        src={albumArtUrl(item.albumart)}
                        current={isCurrent}
                      />
                    }
                    title={item.name || item.title || "Pista"}
                    subtitle={subtitle}
                    duration={item.duration ? formatTime(item.duration) : ""}
                    current={isCurrent}
                    label={`Reproducir ${item.name || item.title || "pista"} desde la cola`}
                    onClick={() => onPlayAt(index)}
                    buttonRef={
                      isCurrent
                        ? (node) => {
                            currentRef.current = node;
                          }
                        : undefined
                    }
                  />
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
        <Toast variant="queue-error">{actionError}</Toast>
      ) : null}
    </Screen>
  );
}
