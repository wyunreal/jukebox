import { useCallback, useState } from "react";
import { NowPlaying } from "./components/NowPlaying.jsx";
import { QueueView } from "./components/QueueView.jsx";
import { PotToast } from "./components/PotToast.jsx";
import { useVolumio } from "./hooks/useVolumio.js";
import { useElapsed } from "./hooks/useElapsed.js";
import { useNavCommands, usePotToast } from "./hooks/useBoxEvents.js";

export default function App() {
  const { state, error, actions } = useVolumio();
  const { elapsed, duration } = useElapsed(state);
  const [queueOpen, setQueueOpen] = useState(
    () => new URLSearchParams(window.location.search).get("queue") === "1",
  );
  const potToast = usePotToast();

  const openQueue = useCallback(() => setQueueOpen(true), []);
  const closeQueue = useCallback(() => setQueueOpen(false), []);

  const handleNav = useCallback((view) => {
    if (view === "home") setQueueOpen(false);
    else if (view === "queue") setQueueOpen(true);
    else if (view === "toggle") setQueueOpen((open) => !open);
  }, []);
  useNavCommands(handleNav);

  return (
    <main className="app">
      <NowPlaying
        state={state}
        error={error}
        elapsed={elapsed}
        duration={duration}
        actions={actions}
        hidden={queueOpen}
        onOpenQueue={openQueue}
      />
      {queueOpen ? <QueueView onClose={closeQueue} /> : null}
      <PotToast message={potToast} />
    </main>
  );
}
