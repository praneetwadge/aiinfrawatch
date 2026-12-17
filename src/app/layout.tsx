import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const description = "Custom AI workstations, cloud infrastructure, and AI tool and agent setup for creators, studios and technical teams.";

export const metadata: Metadata = {
  metadataBase: new URL("https://aiinfrawatch.vercel.app"),
  title: { default: "Compute, by design. · AIInfraWatch", template: "%s · AIInfraWatch" },
  description,
  robots: { index: true, follow: true },
  openGraph: { title: "Compute, by design.", description, url: "/", siteName: "AIInfraWatch", type: "website" },
  twitter: { card: "summary_large_image", title: "Compute, by design.", description },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Source+Serif+4:ital,opsz,wght@0,8..60,300;0,8..60,400;0,8..60,600;1,8..60,300;1,8..60,400&family=DM+Mono:wght@300;400;500&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
