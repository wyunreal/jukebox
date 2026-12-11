import type { PropsWithChildren, SVGProps } from "react";

function Svg({
  children,
  ...props
}: PropsWithChildren<SVGProps<SVGSVGElement>>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function PlayIcon() {
  return (
    <Svg>
      <path d="M8 5v14l11-7z" />
    </Svg>
  );
}

export function PauseIcon() {
  return (
    <Svg>
      <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
    </Svg>
  );
}

export function PreviousIcon() {
  return (
    <Svg>
      <path d="M6 6h2v12H6zm3.5 6L18 6v12z" />
    </Svg>
  );
}

export function NextIcon() {
  return (
    <Svg>
      <path d="M16 6h2v12h-2zM6 6l8.5 6L6 18z" />
    </Svg>
  );
}

export function QueueIcon() {
  return (
    <Svg>
      <path d="M3 6h12v2H3zm0 5h12v2H3zm0 5h8v2H3zm11 0v6l6-3z" />
    </Svg>
  );
}

export function VolumeIcon() {
  return (
    <Svg>
      <path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />
    </Svg>
  );
}

export function MuteIcon() {
  return (
    <Svg>
      <path d="M4 9v6h4l5 4V5L8 9H4zm12.7-.3-1.4 1.4 1.7 1.9-1.7 1.9 1.4 1.4 1.7-1.9 1.7 1.9 1.4-1.4-1.7-1.9 1.7-1.9-1.4-1.4-1.7 1.9z" />
    </Svg>
  );
}

export function BackIcon() {
  return (
    <Svg>
      <path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z" />
    </Svg>
  );
}

export function ChevronRightIcon() {
  return (
    <Svg>
      <path d="M8.6 16.6 14 12 8.6 7.4 10 6l6 6-6 6z" />
    </Svg>
  );
}

export function ChevronUpIcon() {
  return (
    <Svg>
      <path d="M12 6 5 14h14z" />
    </Svg>
  );
}

export function ChevronDownIcon() {
  return (
    <Svg>
      <path d="M12 18 5 10h14z" />
    </Svg>
  );
}

export function PlusIcon() {
  return (
    <Svg>
      <path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />
    </Svg>
  );
}

export function TrashIcon() {
  return (
    <Svg>
      <path d="M9 3h6l1 2h4v2H4V5h4zm-3 4h12v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" />
    </Svg>
  );
}

export function MusicIcon() {
  return (
    <Svg>
      <path d="M12 3v10.6a3.5 3.5 0 1 0 2 3.1V7h5V3z" />
    </Svg>
  );
}
