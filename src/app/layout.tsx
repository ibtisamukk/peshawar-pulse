import type { Metadata, Viewport } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Peshawar Pulse — Live Civic Issue & Community Verification Map",
  description:
    "Real-time community intelligence for Peshawar. Report local civic problems, tap 'Still happening' to verify active hotspots live, and track resolutions across every neighborhood.",
  applicationName: "Peshawar Pulse",
  keywords: [
    "Peshawar",
    "Civic Tech",
    "Community Verification",
    "Supabase",
    "Real-time Map",
    "Hayatabad",
    "University Town",
  ],
  openGraph: {
    title: "Peshawar Pulse — Live Civic Issue & Community Verification Map",
    description:
      "Report local problems across Peshawar, confirm what is still happening in real time, and see community-verified hotspots rise instantly.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#070b0f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} antialiased selection:bg-emerald-500/30 selection:text-emerald-200`}
      >
        {children}
      </body>
    </html>
  );
}
