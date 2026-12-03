import { Geist, Geist_Mono } from "next/font/google";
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
  title: "AVOTE — Plateforme événementielle interactive",
  description:
    "Plateforme événementielle interactive : vote en direct, sondage et quiz interactifs, consultation interactive et mini-site événementiel — avant, pendant et après, par lien ou QR code.",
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
