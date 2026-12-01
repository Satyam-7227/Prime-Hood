export interface NavItem {
  label: string;
  href: string;
}

export interface FooterColumn {
  heading: string;
  links: NavItem[];
}

export const SITE_CONFIG = {
  brandName: "PRIME.HOOD",
  tagline: "India-made premium streetwear. Every piece tells a story.",
  supportEmail: "support@primhood.in",
  /**
   * Approved brand messaging only. Do not add unconfirmed shipping thresholds
   * or promotional discounts here without explicit business approval.
   */
  announcementText: "INDIA-MADE PREMIUM STREETWEAR · EVERY PIECE TELLS A STORY",
  navLinks: [
    { label: "Drops", href: "/collections" },
    { label: "Collections", href: "/collections" },
    { label: "Scan Your Story", href: "/scan" },
  ] satisfies NavItem[],
  footerColumns: [
    {
      heading: "Shop",
      links: [
        { label: "All Collections", href: "/collections" },
        { label: "Search Catalogue", href: "/search" },
        { label: "Scan Your Story", href: "/scan" },
        { label: "Your Bag", href: "/cart" },
      ],
    },
    {
      heading: "Support",
      links: [
        { label: "Contact Us", href: "/contact" },
        { label: "Shipping Policy", href: "/policies/shipping" },
        { label: "Returns & Refunds", href: "/policies/returns" },
        { label: "Size & Fit Guide", href: "/policies/size-guide" },
      ],
    },
    {
      heading: "Legal",
      links: [
        { label: "Privacy Policy", href: "/policies/privacy" },
        { label: "Terms of Service", href: "/policies/terms" },
        { label: "Cancellation Policy", href: "/policies/cancellation" },
      ],
    },
  ] satisfies FooterColumn[],
  social: {
    // Leave empty until verified official profile URLs are ready
    instagram: "",
  },
} as const;
