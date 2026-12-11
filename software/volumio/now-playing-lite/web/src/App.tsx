import { useCallback, useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { NowPlaying } from "./components/NowPlaying";
import { LibraryView } from "./components/LibraryView";
import { QueueView } from "./components/QueueView";
import { PotToast } from "./components/PotToast";
import { useVolumio } from "./hooks/useVolumio";
import { useElapsed } from "./hooks/useElapsed";
import { useNavCommands, usePotToast } from "./hooks/useBoxEvents";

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
    (view: string) => {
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
        <Route
          path="/library/add"
          element={<LibraryView state={state} actions={actions} mode="add" />}
        />
        <Route path="/queue" element={<QueueView state={state} actions={actions} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <PotToast message={potToast} />
    </main>
  );
}
