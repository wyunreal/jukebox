import type { ReactNode } from "react";

export function HeroHeader({
  eyebrow,
  actions,
}: {
  eyebrow: ReactNode;
  actions: ReactNode;
}) {
  return (
    <header className="now-top">
      <span className="eyebrow">{eyebrow}</span>
      <div className="top-actions">{actions}</div>
    </header>
  );
}

export function ScreenHeader({
  left,
  title,
  right,
}: {
  left: ReactNode;
  title: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="screen-top">
      {left}
      <span className="screen-heading">{title}</span>
      {right}
    </header>
  );
}

export function HeaderActions({ children }: { children: ReactNode }) {
  return <div className="queue-header-actions">{children}</div>;
}
