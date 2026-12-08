import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-serif-brand",
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "Temu Kain — Sistem Pengelolaan Usaha",
  description:
    "Aplikasi internal Temu Kain (Batik · Lurik · Jahit) — Wukirsari, Baleharjo, Wonosari, Gunungkidul",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#293E35",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${instrumentSerif.variable}`}>
      <body className="min-h-screen bg-[#F3EBDD] text-[#293E35] antialiased">
        {children}
      </body>
    </html>
  );
}
