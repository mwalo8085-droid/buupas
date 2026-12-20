import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import PopularRoutes from "@/components/PopularRoutes";
import ScrollHeader from "@/components/ScrollHeader";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/** Real 404 (the status code is set by Next.js) with ways back into the booking flow. */
export default function NotFound() {
  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <main className="min-h-[60vh] bg-[#f8fafc] pb-10 pt-28">
        <div className="bp-container">
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-ink-strong">
            We could not find that page
          </h1>
          <p className="mt-2 max-w-[620px] text-[14px] leading-6 text-muted-txt">
            The link may be old or mistyped. You can search for a bus from the{" "}
            <Link href="/" className="font-bold text-brand hover:underline">
              home page
            </Link>
            , browse{" "}
            <Link href="/buses" className="font-bold text-brand hover:underline">
              all bus routes
            </Link>
            , or{" "}
            <Link href="/contact-us" className="font-bold text-brand hover:underline">
              contact us
            </Link>{" "}
            if you need help with a booking.
          </p>
        </div>
        <PopularRoutes limit={8} />
      </main>
      <Footer />
    </>
  );
}
