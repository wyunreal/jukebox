import type { ReactNode } from "react";

export function MetaText({ children }: { children: ReactNode }) {
  return <span className="top-count">{children}</span>;
}
