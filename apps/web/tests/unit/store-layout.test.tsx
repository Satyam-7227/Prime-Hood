import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { StoreShell } from "@/components/layout/store-shell";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SITE_CONFIG } from "@/lib/config/site";

let mockPathname = "/collections";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    onClick?: React.MouseEventHandler<HTMLAnchorElement>;
    [key: string]: unknown;
  }) => (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
      }}
      {...props}
    >
      {children}
    </a>
  ),
}));

describe("AnnouncementBar", () => {
  it("renders approved brand announcement text", () => {
    render(<AnnouncementBar />);
    const bar = screen.getByTestId("announcement-bar");
    expect(bar).toBeInTheDocument();
    expect(bar).toHaveTextContent(SITE_CONFIG.announcementText);
    expect(bar.textContent).not.toMatch(/499|free shipping/i);
  });
});

describe("SiteHeader", () => {
  beforeEach(() => {
    mockPathname = "/collections";
  });

  it("renders skip link, desktop nav links, wordmark, and utility icons", () => {
    render(<SiteHeader />);

    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
      "href",
      "#main-content"
    );
    expect(screen.getByRole("link", { name: "PRIME.HOOD Home" })).toHaveAttribute("href", "/");

    const desktopNav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(desktopNav).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Drops" })[0]).toHaveAttribute("href", "/collections");
    expect(screen.getAllByRole("link", { name: "Collections" })[0]).toHaveAttribute(
      "href",
      "/collections"
    );
    expect(screen.getAllByRole("link", { name: "Scan Your Story" })[0]).toHaveAttribute(
      "href",
      "/scan"
    );

    expect(screen.getByRole("link", { name: "Search" })).toHaveAttribute("href", "/search");
    expect(screen.getByRole("link", { name: "Wishlist" })).toHaveAttribute(
      "href",
      "/account/wishlist"
    );
    expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute("href", "/account");
    expect(screen.getByRole("button", { name: "Shopping Bag" })).toHaveAttribute(
      "aria-haspopup",
      "dialog"
    );
  });
});

describe("MobileNav", () => {
  it("opens on click, manages focus, and closes on Escape or close button", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    const trigger = screen.getByRole("button", { name: "Open navigation menu" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog", { name: "Mobile navigation" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-hidden", "false");

    const closeBtn = screen.getByRole("button", { name: "Close navigation menu" });
    expect(closeBtn).toHaveFocus();

    // Press Escape to close and restore focus to trigger
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();

    // Re-open and close via close button
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.click(closeBtn);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when clicking a navigation link inside the drawer", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    const trigger = screen.getByRole("button", { name: "Open navigation menu" });
    await user.click(trigger);

    const scanLink = screen.getByRole("link", { name: "Scan Your Story" });
    await user.click(scanLink);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

describe("SiteFooter", () => {
  it("renders real brand info, policy links, and no fake newsletter or social links", () => {
    render(<SiteFooter />);

    expect(screen.getByText(/support@primhood.in/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/policies/privacy"
    );
    expect(screen.getByRole("link", { name: "Terms of Service" })).toHaveAttribute(
      "href",
      "/policies/terms"
    );
    expect(screen.getByRole("link", { name: "Shipping Policy" })).toHaveAttribute(
      "href",
      "/policies/shipping"
    );
    expect(screen.getByRole("link", { name: "Returns & Refunds" })).toHaveAttribute(
      "href",
      "/policies/returns"
    );

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /instagram/i })).not.toBeInTheDocument();
  });
});

describe("StoreShell", () => {
  it("renders announcement bar, header, single main landmark, and footer", () => {
    render(
      <StoreShell>
        <div>Page body</div>
      </StoreShell>
    );

    expect(screen.getByTestId("announcement-bar")).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByText("Page body")).toBeInTheDocument();
  });
});
