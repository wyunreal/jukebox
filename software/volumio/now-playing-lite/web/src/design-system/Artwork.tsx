import { useEffect, useState } from "react";
import { MusicIcon, PlayIcon } from "./Icons";

function useBrokenImage(src: string): [boolean, () => void] {
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [src]);

  return [failed, () => setFailed(true)];
}

export function CoverArt({ src }: { src: string }) {
  const [failed, onError] = useBrokenImage(src);
  const hasArt = Boolean(src && !failed);

  return (
    <div className={`cover${hasArt ? " has-art" : ""}`}>
      {hasArt ? (
        <img src={src} alt="" draggable="false" onError={onError} />
      ) : (
        <MusicIcon />
      )}
    </div>
  );
}

export function RowArtwork({
  src,
  variant,
  current = false,
}: {
  src: string;
  variant: "library" | "queue";
  current?: boolean;
}) {
  const [failed, onError] = useBrokenImage(src);
  const hasArt = Boolean(src && !failed);
  const image = hasArt ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable="false"
      onError={onError}
    />
  ) : (
    <MusicIcon />
  );

  if (variant === "library") {
    return <span className="library-art">{image}</span>;
  }

  return (
    <span className="queue-art">
      {image}
      {current ? (
        <span className="queue-art-playing">
          <PlayIcon />
        </span>
      ) : null}
    </span>
  );
}

export function ArtistAvatar({ name, src }: { name: string; src: string }) {
  const [failed, onError] = useBrokenImage(src);
  const initial = String(name).trim().charAt(0).toUpperCase() || "?";

  return (
    <span className="library-avatar" aria-hidden="true">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          onError={onError}
        />
      ) : (
        initial
      )}
    </span>
  );
}
