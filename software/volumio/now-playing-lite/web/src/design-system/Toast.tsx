import type { ReactNode } from "react";

export type ToastVariant =
  | "queue-error"
  | "library-busy"
  | "library-success"
  | "playlist-success"
  | "playlist-error";

const TOAST_CLASS: Record<ToastVariant, string> = {
  "queue-error": "queue-toast",
  "library-busy": "library-busy",
  "library-success": "library-toast",
  "playlist-success": "playlist-toast",
  "playlist-error": "playlist-toast is-error",
};

export function Toast({
  variant,
  children,
}: {
  variant: ToastVariant;
  children: ReactNode;
}) {
  const isError = variant === "queue-error" || variant === "playlist-error";
  return (
    <div className={TOAST_CLASS[variant]} role={isError ? "alert" : "status"}>
      {children}
    </div>
  );
}
