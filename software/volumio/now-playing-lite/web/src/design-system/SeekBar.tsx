import { useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

function ratioAt(event: { clientX: number }, element: HTMLElement): number {
  const rect = element.getBoundingClientRect();
  if (!rect.width) return 0;
  return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
}

export function SeekBar({
  elapsed,
  duration,
  onSeek,
  disabled = false,
}: {
  elapsed: number;
  duration: number;
  onSeek: (seconds: number) => void;
  disabled?: boolean;
}) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const available = duration > 0 && !disabled;
  const elapsedRatio = duration > 0 ? elapsed / duration : 0;
  const ratio = available
    ? Math.max(0, Math.min(1, dragRatio ?? elapsedRatio))
    : 0;
  const shownSeconds = dragRatio != null ? dragRatio * duration : elapsed;

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (!available) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture is best effort */
    }
    setDragRatio(ratioAt(event, barRef.current!));
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    if (dragRatio == null || !available) return;
    event.preventDefault();
    setDragRatio(ratioAt(event, barRef.current!));
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    if (dragRatio == null || !available) return;
    const next = ratioAt(event, barRef.current!);
    setDragRatio(null);
    onSeek(next * duration);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (!available) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onSeek(Math.max(0, elapsed - 5));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onSeek(Math.min(duration, elapsed + 5));
    } else if (event.key === "Home") {
      event.preventDefault();
      onSeek(0);
    } else if (event.key === "End") {
      event.preventDefault();
      onSeek(duration);
    }
  }

  return (
    <div
      ref={barRef}
      className={`seek${available ? "" : " is-disabled"}`}
      role="slider"
      aria-label="Posición de la canción"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(shownSeconds)}
      aria-disabled={!available}
      tabIndex={available ? 0 : -1}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => setDragRatio(null)}
      onLostPointerCapture={() => setDragRatio(null)}
      onKeyDown={handleKeyDown}
    >
      <div className="seek-track">
        <div className="seek-fill" style={{ width: `${ratio * 100}%` }} />
        <div className="seek-thumb" style={{ left: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}
