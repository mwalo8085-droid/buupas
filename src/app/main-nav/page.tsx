import type { Metadata } from "next";
import MainNav from "@/components/MainNav";

export const metadata: Metadata = {
  title: "Main nav – BuuPass",
  robots: { index: false, follow: false },
};

export default function MainNavPreviewPage() {
  return (
    <>
      <MainNav activeProduct="Tours" />

      <main className="min-h-screen bg-[#f7f7f9] pt-16">
        <section className="mx-auto max-w-[1200px] px-4 py-16">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-brand">
            Component preview
          </p>
          <h1 className="mt-3 text-[34px] font-extrabold leading-tight text-[#0f172a]">
            nav#main-nav
          </h1>
          <p className="mt-4 max-w-[620px] text-[15px] font-medium text-muted-txt">
            The sticky BuuPass header: brand mark, product tabs with duotone icons, and the
            account cluster with its own micro-copy. Resize the window to see the compact
            desktop row and the magenta drawer on small screens.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {["Buses", "Hotels", "Flights", "Trains", "Tours", "Refer & Earn"].map((item) => (
              <div
                key={item}
                className="rounded-xl border border-line bg-white px-5 py-6 text-[15px] font-semibold text-[#0f172a] shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]"
              >
                {item}
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
