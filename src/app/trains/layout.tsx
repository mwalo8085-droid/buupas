import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Book train tickets in Kenya | BuuPass",
  description: "Search Madaraka Express train times, pick your seat and reserve in minutes. Pay through WhatsApp.",
};

export default function TrainsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
