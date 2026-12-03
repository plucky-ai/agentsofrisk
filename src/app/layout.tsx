import type { Metadata, Viewport } from "next";
import { Geist_Mono, Hanken_Grotesk } from "next/font/google";

import { HOME, SEO_TITLE } from "@/content/home";

import "./globals.css";

const brandFont = Hanken_Grotesk({
  variable: "--font-brand",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Other pages set only their own name and get "Name | Agents of Risk".
  title: { default: SEO_TITLE, template: "%s | Agents of Risk" },
  description: HOME.lede,
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${brandFont.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
