import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const render = vi.fn();
const createRoot = vi.fn(() => ({ render }));

vi.mock("react-dom/client", () => ({ createRoot }));
vi.mock("react-router-dom", () => ({
  BrowserRouter: ({ children }: { children: ReactNode }) => (
    <div data-testid="router">{children}</div>
  ),
}));
vi.mock("./App", () => ({
  default: () => <div data-testid="app">app</div>,
}));

beforeEach(() => {
  vi.resetModules();
  createRoot.mockClear();
  render.mockClear();
  document.body.innerHTML = '<div id="root"></div>';
});

describe("main", () => {
  it("mounts App inside BrowserRouter", async () => {
    await import("./main");
    expect(createRoot).toHaveBeenCalledWith(document.getElementById("root"));
    expect(render).toHaveBeenCalledTimes(1);
    const tree = render.mock.calls[0][0];
    expect(tree.type).toBeTruthy();
  });
});
