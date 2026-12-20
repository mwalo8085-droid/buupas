"use client";

import Link from "next/link";
import ProductNav from "@/components/ProductNav";

/** Plain top bar for the train pages: logo plus the product switcher, always visible. */
export default function TrainHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-[999] flex h-16 items-center gap-3 border-b border-[#00000014] bg-white px-4 sm:px-8">
      <Link href="/" className="shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/brand/buupass-wordmark.svg" alt="BuuPass" width={120} className="block h-auto" />
      </Link>
      <ProductNav variant="scroll" activeProduct="Trains" />
    </header>
  );
}
