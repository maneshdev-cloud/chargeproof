import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "ChargeProof – Powered by Condense | EV Charger Liveware and Trip Planner",
  description:
    "EV Charger Liveware and Trip Planner with 4-signal charger verification, Indian EV battery catalog, and real-time Condense alerts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jakarta.variable} dark h-full antialiased`}
    >
      <body className="min-h-full overflow-x-hidden bg-[#050811] font-sans text-zinc-100">{children}</body>
    </html>
  );
}
