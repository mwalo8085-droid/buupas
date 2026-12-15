import type { Metadata } from "next";

import "./globals.css";
import AuthProvider from "@/components/AuthProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://buupass.com"),
  title: {
    template: "%s | BuuPass",
    default: "BuuPass – Bus, Hotel & Travel Booking",
  },
  description:
    "Book buses, hotels, flights and tours across Kenya and East Africa with BuuPass.",
  openGraph: {
    siteName: "BuuPass",
    title: "BuuPass – Bus, Hotel & Travel Booking",
    description:
      "Book buses, hotels, flights and tours across Kenya and East Africa with BuuPass.",
    type: "website",
    url: "https://bupass.com",
  },
};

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
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
