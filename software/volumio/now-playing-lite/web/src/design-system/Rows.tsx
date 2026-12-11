import type { ReactNode, Ref } from "react";

export function RowText({
  variant,
  title,
  subtitle,
}: {
  variant: "library" | "queue";
  title: ReactNode;
  subtitle?: ReactNode;
}) {
  return (
    <span className={`${variant}-text`}>
      <span className={`${variant}-title`}>{title}</span>
      {subtitle ? <span className={`${variant}-subtitle`}>{subtitle}</span> : null}
    </span>
  );
}

export function LibraryRow({
  media,
  title,
  subtitle,
  action,
  current = false,
  disabled = false,
  onClick,
}: {
  media: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  action: ReactNode;
  current?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`library-row${current ? " is-current" : ""}`}
      onClick={onClick}
      disabled={disabled}
    >
      {media}
      <RowText variant="library" title={title} subtitle={subtitle} />
      <span className="library-action">{action}</span>
    </button>
  );
}

export function QueueRow({
  index,
  media,
  title,
  subtitle,
  duration,
  current,
  label,
  onClick,
  buttonRef,
}: {
  index: number;
  media: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  duration: ReactNode;
  current: boolean;
  label: string;
  onClick: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      type="button"
      ref={buttonRef}
      className={`queue-row${current ? " is-current" : ""}`}
      onClick={onClick}
      aria-current={current ? "true" : undefined}
      aria-label={label}
    >
      <span className="queue-number">{index}</span>
      {media}
      <RowText variant="queue" title={title} subtitle={subtitle} />
      <span className="queue-duration">{duration}</span>
    </button>
  );
}
