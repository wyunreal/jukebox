import type { ReactNode } from "react";

export type ToastVariant = "queue-error" | "library-busy" | "library-success";

const TOAST_CLASS: Record<ToastVariant, string> = {
  "queue-error": "queue-toast",
  "library-busy": "library-busy",
  "library-success": "library-toast",
};

export function Toast({
  variant,
  children,
}: {
  variant: ToastVariant;
  children: ReactNode;
}) {
  return (
    <div
      className={TOAST_CLASS[variant]}
      role={variant === "queue-error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
