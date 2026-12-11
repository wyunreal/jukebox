import type { PotToastContent } from "../lib/types";

export function PotToast({ content }: { content: PotToastContent | null }) {
  if (!content) return null;
  return (
    <div className="pot-toast" role="status" aria-live="polite">
      <span>{content.label}</span>
      <strong>{content.value}</strong>
      {content.unit ? <small>{content.unit}</small> : null}
    </div>
  );
}
