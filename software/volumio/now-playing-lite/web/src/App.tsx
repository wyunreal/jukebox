import { useCallback, useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { NowPlaying } from "./components/NowPlaying";
import { LibraryView } from "./components/LibraryView";
import { QueueView } from "./components/QueueView";
import { PlaylistToast } from "./components/PlaylistToast";
import { PotToast } from "./components/PotToast";
import { useVolumio } from "./hooks/useVolumio";
import { useElapsed } from "./hooks/useElapsed";
import { useFavourite } from "./hooks/useFavourite";
import { usePlaylistSave } from "./hooks/usePlaylistSave";
import { useNavCommands, usePotToast } from "./hooks/useBoxEvents";

export default function App() {
  const { state, error, actions } = useVolumio();
  const { elapsed, duration } = useElapsed(state);
  const potToast = usePotToast();
  const playlist = usePlaylistSave();
  const favourite = useFavourite(state);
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

  const handleUiAction = useCallback(
    (action: string) => {
      if (action === "savequeue") void playlist.save();
      else if (action === "favourite") void favourite.toggle();
    },
    [playlist.save, favourite.toggle],
  );
  useNavCommands(handleNav, handleUiAction);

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
              favourite={favourite.favourite}
              favouriteBusy={favourite.busy}
              onToggleFavourite={favourite.toggle}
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
      <PlaylistToast toast={playlist.toast} />
    </main>
  );
}
