import { useEffect, useRef, useState } from "react";
import { useQueue } from "../hooks/useQueue";
import type { VolumioActions, VolumioState } from "../lib/types";
import { QueueScreen } from "./QueueScreen";

export function QueueView({
  state,
  actions,
}: {
  state: VolumioState | null;
  actions: VolumioActions;
}) {
  const { queue, loading, error, refresh } = useQueue();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const currentRef = useRef<HTMLButtonElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [actionError, setActionError] = useState("");
  const current =
    typeof state?.position === "number" && Number.isInteger(state.position)
      ? state.position
      : -1;
  const hasQueue = queue.length > 0;

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "center" });
  }, [hasQueue, current]);

  useEffect(() => {
    if (!confirmClear) return undefined;
    const timer = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  async function handleClearQueue(): Promise<void> {
    if (!confirmClear) {
      setConfirmClear(true);
      setActionError("");
      return;
    }
    setConfirmClear(false);
    const response = await actions.clearQueue();
    if (!response) {
      setActionError("No se pudo vaciar la cola");
      return;
    }
    await refresh();
  }

  return (
    <QueueScreen
      state={state}
      queue={queue}
      loading={loading}
      error={error}
      current={current}
      confirmClear={confirmClear}
      actionError={actionError}
      scrollRef={scrollRef}
      currentRef={currentRef}
      onPlayAt={actions.playAt}
      onClear={() => void handleClearQueue()}
    />
  );
}
