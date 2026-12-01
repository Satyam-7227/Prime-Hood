import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";

describe("Button component", () => {
  it("renders with default primary variant and handles click", async () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Shop Now</Button>);

    const button = screen.getByRole("button", { name: "Shop Now" });
    expect(button).toBeInTheDocument();
    expect(button.className).toContain("bg-white");
    expect(button.className).toContain("text-black");

    await userEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("renders secondary and outline variants properly", () => {
    const { rerender } = render(<Button variant="secondary">Secondary</Button>);
    let button = screen.getByRole("button", { name: "Secondary" });
    expect(button.className).toContain("bg-ph-surface");

    rerender(<Button variant="outline">Outline</Button>);
    button = screen.getByRole("button", { name: "Outline" });
    expect(button.className).toContain("border-ph-border");
  });

  it("disables button when disabled or isLoading is set", () => {
    const { rerender } = render(<Button disabled>Disabled</Button>);
    let button = screen.getByRole("button", { name: "Disabled" });
    expect(button).toBeDisabled();

    rerender(<Button isLoading>Loading</Button>);
    button = screen.getByRole("button", { name: "Loading" });
    expect(button).toBeDisabled();
    expect(button.querySelector("span.animate-spin")).toBeInTheDocument();
  });
});

describe("Badge component", () => {
  it("renders with default variant", () => {
    render(<Badge>In Stock</Badge>);
    const badge = screen.getByText("In Stock");
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain("bg-ph-surface");
  });

  it("renders limited edition variant with amber highlight", () => {
    render(<Badge variant="limited">Limited Drop</Badge>);
    const badge = screen.getByText("Limited Drop");
    expect(badge.className).toContain("bg-ph-amber");
  });

  it("renders out-of-stock variant", () => {
    render(<Badge variant="oos">Sold Out</Badge>);
    const badge = screen.getByText("Sold Out");
    expect(badge.className).toContain("bg-ph-graphite");
  });
});

describe("IconButton component", () => {
  it("renders with accessible aria-label and handles click", async () => {
    const handleClick = vi.fn();
    render(
      <IconButton aria-label="Open Cart" onClick={handleClick}>
        <span aria-hidden="true">🛒</span>
      </IconButton>
    );

    const button = screen.getByRole("button", { name: "Open Cart" });
    expect(button).toBeInTheDocument();

    await userEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
