import Link from "next/link";
import FlightsHome from "@/components/FlightsHome";

export const instant = false;

interface FlightRoutePageProps {
  params: Promise<{ route: string }>;
}

export default async function FlightRoutePage({ params }: FlightRoutePageProps) {
  const { route } = await params;
  const [from, to] = route.split("-to-").map((part) => part.replace(/-/g, " "));
  const fromName = from ? from.replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Nairobi";
  const toName = to ? to.replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Mombasa";

  return (
    <>
      <section className="bg-[#17172f] px-5 py-10 text-white"><div className="mx-auto max-w-[1180px]"><Link href="/flights/" className="text-sm font-bold text-white/70 hover:text-white">← All flights</Link><h1 className="mt-8 text-3xl font-extrabold tracking-[-0.04em]">{fromName} to {toName} flights</h1><p className="mt-2 text-sm text-white/65">Compare fares and book your next flight with BuuPass.</p></div></section>
      <div className="mx-auto max-w-[1180px] px-5 py-10"><div className="rounded-2xl border border-[#e9edf3] bg-white p-6 shadow-sm"><p className="text-sm font-bold text-[#64748b]">Route search</p><div className="mt-4 flex flex-wrap items-center gap-4"><span className="rounded-xl bg-[#fdf2f8] px-5 py-3 text-sm font-extrabold text-brand">{fromName}</span><span className="text-brand">→</span><span className="rounded-xl bg-[#fdf2f8] px-5 py-3 text-sm font-extrabold text-brand">{toName}</span><Link href={`/flights/?from=${encodeURIComponent(fromName)}&to=${encodeURIComponent(toName)}`} className="rounded-xl bg-[#cf2264] px-5 py-3 text-sm font-extrabold text-white">Search available flights</Link></div></div></div>
      <FlightsHome />
    </>
  );
}
