import { potToastText } from "../lib/format.js";

export function PotToast({ message }) {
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
