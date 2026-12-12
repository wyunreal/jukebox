import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNavCommands, usePotToast } from "./useBoxEvents";

class MockEventSource {
  static instances: MockEventSource[] = [];

  url: string;
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  close = vi.fn();

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  MockEventSource.instances = [];
  vi.stubGlobal("EventSource", MockEventSource);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function send(source: MockEventSource, data: unknown): void {
  act(() => {
    source.onmessage?.({
      data: JSON.stringify(data),
    } as MessageEvent<string>);
  });
}

describe("usePotToast", () => {
  it("ignores the replayed event and then shows a toast for three seconds", () => {
    const { result } = renderHook(() => usePotToast());
    const source = MockEventSource.instances[0];
    expect(source.url).toBe("http://localhost:3210/events");

    act(() => source.onopen?.());
    send(source, { type: "bass", db: 2, max: 8 });
    expect(result.current).toBeNull();

    act(() => {
      vi.advanceTimersByTime(301);
    });
    send(source, { type: "bass", db: 2, max: 8 });
    expect(result.current).toMatchObject({ type: "bass", db: 2 });

    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(result.current).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBeNull();
  });

  it("ignores malformed events and events without a type", () => {
    const { result } = renderHook(() => usePotToast());
    const source = MockEventSource.instances[0];
    act(() => source.onopen?.());
    act(() => {
      vi.advanceTimersByTime(301);
    });
    act(() => {
      source.onmessage?.({ data: "{" } as MessageEvent<string>);
      source.onmessage?.({ data: JSON.stringify({ db: 2 }) } as MessageEvent<string>);
    });
    expect(result.current).toBeNull();
  });

  it("handles EventSource failures", () => {
    vi.stubGlobal(
      "EventSource",
      class {
        constructor() {
          throw new Error("unsupported");
        }
      },
    );
    const { result } = renderHook(() => usePotToast());
    expect(result.current).toBeNull();
  });

  it("closes the stream on unmount", () => {
    const { unmount } = renderHook(() => usePotToast());
    const source = MockEventSource.instances[0];
    unmount();
    expect(source.close).toHaveBeenCalled();
  });

  it("works before onopen fires", () => {
    const { result } = renderHook(() => usePotToast());
    send(MockEventSource.instances[0], { type: "treble", db: -1, max: 8 });
    expect(result.current).toMatchObject({ type: "treble" });
  });
});

describe("useNavCommands", () => {
  it("ignores the replayed command, then forwards navigation messages", () => {
    const onNav = vi.fn();
    renderHook(() => useNavCommands(onNav));
    const source = MockEventSource.instances[0];
    expect(source.url).toBe("http://localhost:3211/events");

    act(() => source.onopen?.());
    send(source, { type: "nav", view: "queue" });
    expect(onNav).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(301);
    });
    send(source, { type: "nav", view: "queue" });
    expect(onNav).toHaveBeenCalledWith("queue");

    send(source, { type: "nav" });
    send(source, { type: "other", view: "home" });
    send(source, { type: "ui", action: "savequeue" });
    expect(onNav).toHaveBeenCalledTimes(1);
  });

  it("forwards UI actions after the replay guard", () => {
    const onNav = vi.fn();
    const onUiAction = vi.fn();
    renderHook(() => useNavCommands(onNav, onUiAction));
    const source = MockEventSource.instances[0];

    act(() => source.onopen?.());
    send(source, { type: "ui", action: "savequeue" });
    expect(onUiAction).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(301);
    });
    send(source, { type: "ui", action: "savequeue" });
    expect(onUiAction).toHaveBeenCalledWith("savequeue");

    send(source, { type: "ui" });
    send(source, { type: "nav", view: "queue" });
    expect(onUiAction).toHaveBeenCalledTimes(1);
    expect(onNav).toHaveBeenCalledWith("queue");
  });

  it("ignores malformed messages", () => {
    const onNav = vi.fn();
    renderHook(() => useNavCommands(onNav));
    const source = MockEventSource.instances[0];
    act(() => {
      source.onmessage?.({ data: "{" } as MessageEvent<string>);
    });
    expect(onNav).not.toHaveBeenCalled();
  });

  it("handles EventSource failures", () => {
    const onNav = vi.fn();
    vi.stubGlobal(
      "EventSource",
      class {
        constructor() {
          throw new Error("unsupported");
        }
      },
    );
    renderHook(() => useNavCommands(onNav));
    expect(onNav).not.toHaveBeenCalled();
  });

  it("closes the stream on unmount", () => {
    const onNav = vi.fn();
    const { unmount } = renderHook(() => useNavCommands(onNav));
    const source = MockEventSource.instances[0];
    unmount();
    expect(source.close).toHaveBeenCalled();
  });
});
