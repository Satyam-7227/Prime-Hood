import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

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
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
