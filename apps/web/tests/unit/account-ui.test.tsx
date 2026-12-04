import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccountNav } from "@/components/account/account-nav";
import { ProfileForm } from "@/components/account/profile-form";
import {
  AddressManager,
  type SavedAddress,
} from "@/components/account/address-manager";
import {
  WishlistGrid,
  type WishlistDisplayItem,
} from "@/components/account/wishlist-grid";
import { WishlistToggleButton } from "@/components/product/wishlist-toggle-button";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
let mockPathname = "/account/addresses";
let mockSessionUser: { id: string } | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
  usePathname: () => mockPathname,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({
        data: { session: mockSessionUser ? { user: mockSessionUser } : null },
      }),
    },
  }),
}));

describe("AccountNav", () => {
  beforeEach(() => {
    mockPathname = "/account/addresses";
  });

  it("marks active route with aria-current and includes POST logout form", () => {
    const { container } = render(<AccountNav />);
    const activeLinks = screen.getAllByRole("link", { name: /Addresses/i });
    expect(activeLinks.length).toBeGreaterThan(0);
    for (const link of activeLinks) {
      expect(link).toHaveAttribute("aria-current", "page");
    }

    const logoutForms = container.querySelectorAll(
      'form[action="/api/auth/logout"][method="POST"]'
    );
    expect(logoutForms.length).toBeGreaterThan(0);
  });
});

describe("ProfileForm", () => {
  beforeEach(() => {
    mockRefresh.mockReset();
    vi.restoreAllMocks();
  });

  it("shows validation error for short name without calling API", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const user = userEvent.setup();

    render(
      <ProfileForm
        initialProfile={{
          name: "Aarav",
          email: "aarav@primehood.in",
          phone: null,
          created_at: "2026-01-15T10:00:00Z",
        }}
      />
    );

    const nameInput = screen.getByLabelText(/Full Name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "A");
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    const matches = await screen.findAllByText(
      /Full name must be at least 2 characters/i
    );
    expect(matches.length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("submits updated name and phone to PATCH /api/account/profile", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          profile: { name: "Rohan Verma", phone: "+919876543210" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    const user = userEvent.setup();

    render(
      <ProfileForm
        initialProfile={{
          name: "Aarav",
          email: "aarav@primehood.in",
          phone: null,
          created_at: "2026-01-15T10:00:00Z",
        }}
      />
    );

    const nameInput = screen.getByLabelText(/Full Name/i);
    const phoneInput = screen.getByLabelText(/Mobile Number/i);

    await user.clear(nameInput);
    await user.type(nameInput, "Rohan Verma");
    await user.type(phoneInput, "9876543210");
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/account/profile",
        expect.objectContaining({ method: "PATCH" })
      );
    });
    expect(
      await screen.findByText(/Your profile details have been saved/i)
    ).toBeInTheDocument();
    expect(mockRefresh).toHaveBeenCalled();
  });
});

describe("AddressManager", () => {
  beforeEach(() => {
    mockRefresh.mockReset();
    vi.restoreAllMocks();
  });

  it("adds a new address and removes it cleanly", async () => {
    const createdAddress: SavedAddress = {
      id: "550e8400-e29b-41d4-a716-446655440010",
      recipient: "Kabir Mehta",
      phone: "+919820012345",
      line1: "14 Pali Hill",
      line2: null,
      city: "Mumbai",
      state: "Maharashtra",
      postal_code: "400050",
      country: "IN",
      is_default: true,
      created_at: "2026-02-01T12:00:00Z",
    };

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ address: createdAddress }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ deletedId: createdAddress.id }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ addresses: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    const user = userEvent.setup();
    render(<AddressManager initialAddresses={[]} />);

    expect(screen.getByText(/No saved addresses yet/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Add New Address/i }));
    await user.type(screen.getByLabelText(/Recipient Name/i), "Kabir Mehta");
    await user.type(screen.getByLabelText(/Mobile Number/i), "9820012345");
    await user.type(screen.getByLabelText(/Address Line 1/i), "14 Pali Hill");
    await user.type(screen.getByLabelText(/City \/ District/i), "Mumbai");
    await user.selectOptions(
      screen.getByLabelText(/State \/ Union Territory/i),
      "Maharashtra"
    );
    await user.type(screen.getByLabelText(/PIN Code/i), "400050");

    await user.click(screen.getByRole("button", { name: /Save Address/i }));

    expect(await screen.findByText("Kabir Mehta")).toBeInTheDocument();
    expect(screen.getByText("Default")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Delete address for Kabir Mehta/i })
    );
    await user.click(screen.getByRole("button", { name: /^Confirm$/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        `/api/account/addresses/${createdAddress.id}`,
        { method: "DELETE" }
      );
    });
    expect(await screen.findByText(/No saved addresses yet/i)).toBeInTheDocument();
  }, 15000);
});

describe("WishlistGrid & WishlistToggleButton", () => {
  afterEach(() => {
    mockSessionUser = null;
    mockPush.mockReset();
    vi.restoreAllMocks();
  });

  it("removes a saved item from WishlistGrid", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ removedIds: ["wl-1"] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const initialItems: WishlistDisplayItem[] = [
      {
        id: "wl-1",
        productId: "550e8400-e29b-41d4-a716-446655440001",
        variantId: null,
        slug: "obsidian-heavy-hoodie",
        name: "Obsidian Heavy Hoodie",
        brand: "PRIME.HOOD",
        variantLabel: "Size L · Charcoal",
        pricePaise: 399900,
        compareAtPaise: null,
        imageUrl: null,
        inStock: true,
        savedAt: "2026-02-01T10:00:00Z",
      },
    ];

    const user = userEvent.setup();
    render(<WishlistGrid initialItems={initialItems} />);

    expect(screen.getByText("Obsidian Heavy Hoodie")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: /Remove Obsidian Heavy Hoodie from wishlist/i,
      })
    );

    expect(await screen.findByText(/Your wishlist is empty/i)).toBeInTheDocument();
  });

  it("redirects unauthenticated PDP users to /login when clicking Save to Wishlist", async () => {
    mockSessionUser = null;
    const user = userEvent.setup();

    render(
      <WishlistToggleButton
        productId="550e8400-e29b-41d4-a716-446655440001"
        productSlug="obsidian-heavy-hoodie"
      />
    );

    await user.click(screen.getByRole("button", { name: /Save to Wishlist/i }));
    expect(mockPush).toHaveBeenCalledWith(
      "/login?redirectTo=%2Fproducts%2Fobsidian-heavy-hoodie"
    );
  });

  it("toggles wishlist state for authenticated PDP users", async () => {
    mockSessionUser = { id: "user-123" };
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ saved: true }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        })
      );

    const user = userEvent.setup();
    render(
      <WishlistToggleButton
        productId="550e8400-e29b-41d4-a716-446655440001"
        productSlug="obsidian-heavy-hoodie"
      />
    );

    const btn = screen.getByRole("button", { name: /Save to Wishlist/i });
    await user.click(btn);

    expect(
      await screen.findByRole("button", { name: /Saved in Wishlist/i })
    ).toHaveAttribute("aria-pressed", "true");
  });
});
