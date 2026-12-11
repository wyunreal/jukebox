import { potToastText } from "../lib/format";
import type { PotMessage } from "../lib/types";

export function PotToast({ message }: { message: PotMessage | null }) {
  const content = potToastText(message);
  if (!content) return null;
  return (
    <div className="pot-toast" role="status" aria-live="polite">
      <span>{content.label}</span>
      <strong>{content.value}</strong>
      {content.unit ? <small>{content.unit}</small> : null}
    </div>
  );
}
