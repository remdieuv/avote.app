import { Geist, Geist_Mono } from "next/font/google";
import { CANONICAL_SITE_ORIGIN } from "@/lib/siteSeo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL(CANONICAL_SITE_ORIGIN),
  title: "Avote",
  description: "Vote interactif en direct, simple et instantané.",
  icons: {
    icon: "/avote-icon.png",
    shortcut: "/avote-icon.png",
    apple: "/avote-icon.png",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
