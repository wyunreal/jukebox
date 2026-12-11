import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PotToast } from "./PotToast";

describe("PotToast", () => {
  it("renders nothing without a recognised message", () => {
    const { container } = render(<PotToast message={null} />);
    expect(container).toBeEmptyDOMElement();
    const second = render(<PotToast message={{ type: "unknown" }} />);
    expect(second.container).toBeEmptyDOMElement();
  });

  it("renders a balance toast", () => {
    render(<PotToast message={{ type: "balance", pan: -0.4 }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Balance");
    expect(screen.getByText("L 40")).toBeInTheDocument();
  });

  it("renders a tone toast with its unit", () => {
    render(<PotToast message={{ type: "bass", db: 1.25, max: 8 }} />);
    expect(screen.getByText("Graves")).toBeInTheDocument();
    expect(screen.getByText("+1.3")).toBeInTheDocument();
    expect(screen.getByText("dB")).toBeInTheDocument();
  });
});
