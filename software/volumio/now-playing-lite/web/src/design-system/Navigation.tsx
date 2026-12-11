import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function NavLinkButton({
  to,
  icon,
  variant,
  children,
}: {
  to: string;
  icon: ReactNode;
  variant: "top" | "back";
  children: ReactNode;
}) {
  return (
    <Link to={to} className={variant === "top" ? "top-link" : "back-button"}>
      {icon}
      <span>{children}</span>
    </Link>
  );
}

export function ContextButton({
  icon,
  onClick,
  children,
}: {
  icon: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick}>
      {icon}
      <span>{children}</span>
    </button>
  );
}

export function IconLink({
  to,
  label,
  title,
  icon,
}: {
  to: string;
  label: string;
  title: string;
  icon: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="queue-icon-action queue-icon-add"
      aria-label={label}
      title={title}
    >
      {icon}
    </Link>
  );
}
