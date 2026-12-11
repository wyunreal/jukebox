import { useCallback, useEffect, useState } from "react";
import { ChevronDownIcon, ChevronUpIcon } from "./Icons.jsx";

export function ScrollPager({ targetRef, revision }) {
  const [pager, setPager] = useState({ up: false, down: false });

  const update = useCallback(() => {
    const el = targetRef.current;
    if (!el) {
      setPager({ up: false, down: false });
      return;
    }
    const up = el.scrollTop > 2;
    const down = el.scrollTop + el.clientHeight < el.scrollHeight - 2;
    setPager((previous) =>
      previous.up === up && previous.down === down ? previous : { up, down },
    );
  }, [targetRef]);

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return undefined;
    const onScroll = () => update();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);
    const frame = window.requestAnimationFrame(update);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", update);
      window.cancelAnimationFrame(frame);
    };
  }, [targetRef, update]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frame);
  }, [revision, update]);

  function page(direction) {
    const el = targetRef.current;
    if (!el) return;
    el.scrollBy({ top: direction * el.clientHeight * 0.9, behavior: "smooth" });
  }

  const visible = pager.up || pager.down;
  return (
    <div
      className={`scroll-pager${visible ? " is-visible" : ""}`}
      aria-hidden={!visible}
    >
      <button
        type="button"
        onClick={() => page(-1)}
        disabled={!pager.up}
        aria-label="Subir una página"
      >
        <ChevronUpIcon />
      </button>
      <button
        type="button"
        onClick={() => page(1)}
        disabled={!pager.down}
        aria-label="Bajar una página"
      >
        <ChevronDownIcon />
      </button>
    </div>
  );
}
