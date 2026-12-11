import { useEffect, useState } from "react";
import { queueUrl } from "../lib/volumio.js";
import { BackIcon } from "./Icons.jsx";

export function QueueView({ onClose }) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // The native UI can keep background requests open, so do not rely only on
    // the iframe load event for hiding the small loading hint.
    const timer = window.setTimeout(() => setLoaded(true), 6000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <section className="queue-view" aria-label="Cola de reproducción">
      <header className="queue-top">
        <button type="button" className="back-button" onClick={onClose}>
          <BackIcon />
          <span>Ahora suena</span>
        </button>
        <span className="queue-heading">Cola</span>
        <span className="queue-spacer" aria-hidden="true" />
      </header>
      <div className="queue-body">
        {!loaded ? <div className="queue-loading">Cargando cola…</div> : null}
        <iframe
          title="Cola de reproducción de Volumio"
          src={queueUrl()}
          onLoad={() => setLoaded(true)}
        />
      </div>
    </section>
  );
}
