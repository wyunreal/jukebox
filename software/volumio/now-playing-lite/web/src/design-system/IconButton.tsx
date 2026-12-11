import type { ReactNode } from "react";

export type IconButtonVariant = "transport" | "mute" | "primary" | "danger";

function classNameFor(variant: IconButtonVariant, confirming: boolean): string {
  if (variant === "mute") return "icon-button mute-button";
  if (variant === "primary") return "play-button";
  if (variant === "danger") {
    return `queue-icon-action queue-icon-clear${confirming ? " is-confirming" : ""}`;
  }
  return "icon-button";
}

export function IconButton({
  variant,
  label,
  title,
  icon,
  onClick,
  disabled,
  confirming = false,
}: {
  variant: IconButtonVariant;
  label: string;
  title?: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  confirming?: boolean;
}) {
  return (
    <button
      type="button"
      className={classNameFor(variant, confirming)}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={title}
    >
      {icon}
    </button>
  );
}
