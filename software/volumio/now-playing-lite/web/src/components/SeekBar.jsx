import { useRef, useState } from "react";

function ratioAt(event, element) {
  const rect = element.getBoundingClientRect();
  if (!rect.width) return 0;
  return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
}

export function SeekBar({ elapsed, duration, onSeek, disabled }) {
  const barRef = useRef(null);
  const [dragRatio, setDragRatio] = useState(null);
  const available = duration > 0 && !disabled;
  const elapsedRatio = duration > 0 ? elapsed / duration : 0;
  const ratio = available
    ? Math.max(0, Math.min(1, dragRatio ?? elapsedRatio))
    : 0;
  const shownSeconds = dragRatio != null ? dragRatio * duration : elapsed;

  function handlePointerDown(event) {
    if (!available) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture is best effort */
    }
    setDragRatio(ratioAt(event, barRef.current));
  }

  function handlePointerMove(event) {
    if (dragRatio == null || !available) return;
    event.preventDefault();
    setDragRatio(ratioAt(event, barRef.current));
  }

  function handlePointerUp(event) {
    if (dragRatio == null || !available) return;
    const next = ratioAt(event, barRef.current);
    setDragRatio(null);
    onSeek(next * duration);
  }

  function handleKeyDown(event) {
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
