import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  Inter,
  Noto_Sans_JP,
  Shippori_Mincho,
} from "next/font/google";
import { SITE_CONFIG } from "@/lib/constants";
import "./globals.css";

const shipporiMincho = Shippori_Mincho({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-shippori-mincho",
  display: "swap",
});

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant-garamond",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansJp = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-noto-sans-jp",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  title: {
    default: `${SITE_CONFIG.brandName} | Japanese Traditional Crafts`,
    template: `%s | ${SITE_CONFIG.brandName}`,
  },
  description:
    "Curated Japanese traditional crafts presented with studio stories, artisan approval records, and direct consultation.",
  openGraph: {
    type: "website",
    siteName: SITE_CONFIG.brandName,
    url: SITE_CONFIG.siteUrl,
  },
  twitter: {
    card: "summary_large_image",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F8F6F1",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${shipporiMincho.variable} ${cormorantGaramond.variable} ${inter.variable} ${notoSansJp.variable}`}
    >
      <body className="bg-[var(--color-washi)] text-[var(--color-sumi)] antialiased">
        {children}
      </body>
    </html>
  );
}
