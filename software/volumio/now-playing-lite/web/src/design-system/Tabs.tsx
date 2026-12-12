import { useRef } from "react";
import type { KeyboardEvent } from "react";

export interface TabOption<T extends string> {
  value: T;
  label: string;
}

export function Tabs<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<TabOption<T>>;
  onChange: (value: T) => void;
}) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  function focusTab(index: number): void {
    const next = (index + options.length) % options.length;
    buttons.current[next]!.focus();
    onChange(options[next].value);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    const last = options.length - 1;
    if (event.key === "ArrowRight") {
      focusTab(activeIndex === last ? 0 : activeIndex + 1);
    } else if (event.key === "ArrowLeft") {
      focusTab(activeIndex === 0 ? last : activeIndex - 1);
    } else if (event.key === "Home") {
      focusTab(0);
    } else if (event.key === "End") {
      focusTab(last);
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className={`tab${selected ? " is-active" : ""}`}
            onClick={() => onChange(option.value)}
            onKeyDown={handleKeyDown}
          >
            {option.label}
          </button>
        );
      })}
      <span
        className="tab-indicator"
        aria-hidden="true"
        style={{
          width: `${100 / options.length}%`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
    </div>
  );
}
