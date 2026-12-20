import type { Metadata } from "next";

import "./globals.css";
import AuthProvider from "@/components/AuthProvider";
import JsonLd from "@/components/JsonLd";
import { SITE_NAME, SITE_URL, SOCIAL_PROFILES, absoluteUrl } from "@/lib/site";

const DEFAULT_TITLE = "BuuPass – Book Bus Tickets Online in Kenya & East Africa";
const DEFAULT_DESCRIPTION =
  "Compare bus companies and book bus tickets online across Kenya and East Africa. Pick your seat in minutes, no account needed. Also hotels and tours.";

// Note: no site-wide `alternates.canonical` here on purpose. A canonical set in the root layout
// would be inherited by every page and tell Google they are all copies of the home page.
// Each page declares its own canonical.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    template: `%s | ${SITE_NAME}`,
    default: DEFAULT_TITLE,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  manifest: "/manifest.webmanifest",
  icons: {
    // SVG for modern browsers, PNG/ICO fallbacks sized for tabs, bookmarks and Google results.
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    type: "website",
    url: SITE_URL,
    locale: "en_KE",
    images: [{ url: "/images/brand/og-image.png", width: 1200, height: 630, alt: "BuuPass bus booking" }],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: ["/images/brand/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  // Paste the token from Search Console (HTML tag method) into NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  // or verify the domain with a DNS record and leave it empty.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

const siteStructuredData = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": absoluteUrl("/#organization"),
    name: SITE_NAME,
    url: SITE_URL,
    logo: absoluteUrl("/icons/icon-512.png"),
    sameAs: SOCIAL_PROFILES,
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "en-KE",
    publisher: { "@id": absoluteUrl("/#organization") },
  },
];

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
        />
      </head>
      <body>
        <JsonLd data={siteStructuredData} />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
