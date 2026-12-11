import { useCallback, useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { NowPlaying } from "./components/NowPlaying.jsx";
import { LibraryView } from "./components/LibraryView.jsx";
import { QueueView } from "./components/QueueView.jsx";
import { PotToast } from "./components/PotToast.jsx";
import { useVolumio } from "./hooks/useVolumio.js";
import { useElapsed } from "./hooks/useElapsed.js";
import { useNavCommands, usePotToast } from "./hooks/useBoxEvents.js";

export default function App() {
  const { state, error, actions } = useVolumio();
  const { elapsed, duration } = useElapsed(state);
  const potToast = usePotToast();
  const navigate = useNavigate();
  const location = useLocation();
  const pathRef = useRef(location.pathname);

  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  const handleNav = useCallback(
    (view) => {
      if (view === "home") {
        navigate("/");
      } else if (view === "queue") {
        navigate("/queue");
      } else if (view === "toggle") {
        navigate(pathRef.current.startsWith("/queue") ? "/" : "/queue");
      }
    },
    [navigate],
  );
  useNavCommands(handleNav);

  return (
    <main className="app">
      <Routes>
        <Route
          path="/"
          element={
            <NowPlaying
              state={state}
              error={error}
              elapsed={elapsed}
              duration={duration}
              actions={actions}
            />
          }
        />
        <Route path="/library" element={<LibraryView state={state} actions={actions} />} />
        <Route path="/queue" element={<QueueView state={state} actions={actions} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <PotToast message={potToast} />
    </main>
  );
}
