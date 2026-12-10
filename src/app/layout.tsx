import type { Metadata, Viewport } from "next";
import "./globals.css";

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
  themeColor: "#09090b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-zinc-950 text-zinc-50 antialiased selection:bg-emerald-500/25 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
