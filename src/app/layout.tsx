import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Peshawar Pulse — Community Civic Issues & Live Verification Map",
  description:
    "See what is happening across Peshawar right now. Report local civic problems, tap 'Still happening' to confirm active issues with neighbors, and track resolutions live.",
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
    title: "Peshawar Pulse — Community Civic Issues & Live Verification Map",
    description:
      "Report local problems across Peshawar, confirm what is still happening in real time, and help prioritize urgent neighborhood fixes.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f8f9f7",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#f8f9f7] text-stone-900 antialiased selection:bg-emerald-100 selection:text-emerald-900">
        {children}
      </body>
    </html>
  );
}
