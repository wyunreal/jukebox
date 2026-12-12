import type { ReactNode } from "react";

export type IconButtonVariant =
  | "transport"
  | "secondary"
  | "favourite"
  | "mute"
  | "primary"
  | "danger";

function classNameFor(
  variant: IconButtonVariant,
  confirming: boolean,
  pressed: boolean,
): string {
  let className = "icon-button";
  if (variant === "secondary") className = "icon-button secondary-button";
  if (variant === "favourite") className = "icon-button favourite-button";
  if (variant === "mute") className = "icon-button mute-button";
  if (variant === "primary") className = "play-button";
  if (variant === "danger") {
    className = `queue-icon-action queue-icon-clear${confirming ? " is-confirming" : ""}`;
  }
  return `${className}${pressed ? " is-active" : ""}`;
}

export function IconButton({
  variant,
  label,
  title,
  icon,
  onClick,
  disabled,
  confirming = false,
  pressed,
}: {
  variant: IconButtonVariant;
  label: string;
  title?: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  confirming?: boolean;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      className={classNameFor(variant, confirming, Boolean(pressed))}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={title}
      aria-pressed={pressed}
    >
      {icon}
    </button>
  );
}
