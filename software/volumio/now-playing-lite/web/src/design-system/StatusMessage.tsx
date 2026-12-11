import type { ReactNode } from "react";

export type StatusVariant = "library" | "queue" | "library-error" | "offline";

const STATUS_CLASS: Record<StatusVariant, string> = {
  library: "library-status",
  queue: "queue-status",
  "library-error": "library-error",
  offline: "offline",
};

export function StatusMessage({
  variant,
  children,
}: {
  variant: StatusVariant;
  children: ReactNode;
}) {
  return <p className={STATUS_CLASS[variant]}>{children}</p>;
}
