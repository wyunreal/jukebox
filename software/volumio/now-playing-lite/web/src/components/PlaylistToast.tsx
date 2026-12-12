import type { PlaylistToastState } from "../hooks/usePlaylistSave";
import { Toast } from "../design-system";

export function PlaylistToast({ toast }: { toast: PlaylistToastState | null }) {
  if (!toast) return null;
  if (toast.kind === "error") {
    return <Toast variant="playlist-error">{toast.message}</Toast>;
  }
  return (
    <Toast variant="playlist-success">
      Playlist «{toast.name}» guardada
    </Toast>
  );
}
