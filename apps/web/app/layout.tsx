import type { Metadata } from "next";
import { Manrope, Newsreader } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { CartProvider } from "@/components/cart/cart-provider";
import { BagDrawer } from "@/components/cart/bag-drawer";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    template: "%s | PRIME.HOOD",
    default: "PRIME.HOOD — Premium Indian Streetwear",
  },
  description:
    "PRIME.HOOD — India-made premium streetwear with SCAN YOUR STORY. Discover your unique piece.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://www.primhood.in"
  ),
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "PRIME.HOOD",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${manrope.variable} ${newsreader.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ph-black text-ph-text font-body selection:bg-white selection:text-black">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <CartProvider>
            {children}
            <BagDrawer />
          </CartProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
