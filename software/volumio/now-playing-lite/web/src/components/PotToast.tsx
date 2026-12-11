import { potToastText } from "../lib/format";
import type { PotMessage } from "../lib/types";
import { PotToast as PotToastView } from "../design-system/PotToast";

export function PotToast({ message }: { message: PotMessage | null }) {
  return <PotToastView content={potToastText(message)} />;
}
