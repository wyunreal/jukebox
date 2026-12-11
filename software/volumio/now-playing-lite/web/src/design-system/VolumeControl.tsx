import { useEffect, useRef, useState } from "react";
import { MuteIcon, VolumeIcon } from "./Icons";

export function VolumeControl({
  volume,
  mute,
  disabled,
  onVolume,
  onMute,
}: {
  volume: number;
  mute: boolean;
  disabled: boolean;
  onVolume: (value: number) => void;
  onMute: () => void;
}) {
  const [draft, setDraft] = useState(volume);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(volume);
  }, [volume, editing]);

  function commit(): void {
    setEditing(false);
    if (draft !== volume) onVolume(draft);
  }

  return (
    <div className={`volume${disabled ? " is-disabled" : ""}`}>
      <button
        type="button"
        className="icon-button mute-button"
        onClick={onMute}
        disabled={disabled}
        aria-label={mute ? "Activar sonido" : "Silenciar"}
      >
        {mute ? <MuteIcon /> : <VolumeIcon />}
      </button>
      <input
        ref={inputRef}
        className="volume-slider"
        type="range"
        min="0"
        max="100"
        step="1"
        value={draft}
        disabled={disabled}
        aria-label="Volumen"
        onPointerDown={() => setEditing(true)}
        onChange={(event) => {
          setEditing(true);
          setDraft(Number(event.target.value));
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
    </div>
  );
}
