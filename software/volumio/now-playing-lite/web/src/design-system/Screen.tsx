import type { ReactNode } from "react";

export type ScreenLayout = "now-playing" | "library" | "queue";

const SCREEN_CLASS: Record<ScreenLayout, string> = {
  "now-playing": "now-playing",
  library: "screen-view library-view",
  queue: "screen-view queue-view",
};

export function Screen({
  layout,
  label,
  children,
}: {
  layout: ScreenLayout;
  label?: string;
  children: ReactNode;
}) {
  return (
    <section className={SCREEN_CLASS[layout]} aria-label={label}>
      {children}
    </section>
  );
}
