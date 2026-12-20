import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import ScrollHeader from "@/components/ScrollHeader";
import { formatDuration, formatMoney } from "@/lib/format";
import Breadcrumbs from "@/components/Breadcrumbs";
import { pageMetadata } from "@/lib/metadata";
import { absoluteUrl, routePath } from "@/lib/site";
import { listSeoOperators, listSeoRoutes, type SeoOperator, type SeoRoute } from "@/server/services/seo";

// Rebuilt at most once an hour; new routes show up without a redeploy.
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Kenya Bus Routes & Companies – Book Tickets Online | BuuPass",
  absoluteTitle: true,
  description:
    "Browse every bus route and bus company on BuuPass. Compare fares from Nairobi, Mombasa, Kisumu and more, pick your seat and book online without an account.",
  path: "/buses",
});

async function load(): Promise<{ routes: SeoRoute[]; operators: SeoOperator[] }> {
  try {
    const [routes, operators] = await Promise.all([listSeoRoutes(), listSeoOperators()]);
    return { routes, operators };
  } catch (error) {
    console.error("/buses: could not load routes", error);
    return { routes: [], operators: [] };
  }
}

export default async function BusesIndexPage() {
  const { routes, operators } = await load();

  const byOrigin = new Map<string, { name: string; routes: SeoRoute[] }>();
  for (const route of routes) {
    const group = byOrigin.get(route.originId) ?? { name: route.originName, routes: [] };
    group.routes.push(route);
    byOrigin.set(route.originId, group);
  }
  // Biggest departure hubs first (Nairobi, Mombasa, ...).
  const groups = [...byOrigin.values()].sort(
    (a, b) => b.routes.length - a.routes.length || a.name.localeCompare(b.name),
  );

  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
            { "@type": "ListItem", position: 2, name: "Bus tickets", item: absoluteUrl("/buses") },
          ],
        }}
      />
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container">
          <Breadcrumbs
            items={[
              { name: "Home", href: "/" },
              { name: "Bus tickets", href: "/buses" },
            ]}
          />
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-ink-strong">
            Bus tickets in Kenya &amp; East Africa
          </h1>
          <p className="mt-2 max-w-[720px] text-[14px] leading-6 text-muted-txt">
            Pick a route to compare bus companies, fares and departure times, then choose your seat and
            book online. You do not need an account. New to booking online? Read{" "}
            <Link href="/how-to-book-a-bus-ticket" className="font-bold text-brand hover:underline">
              how to book a bus ticket
            </Link>
            .
          </p>

          {groups.length === 0 ? (
            <p className="mt-8 rounded-2xl border border-line bg-white p-6 text-[14px] text-muted-txt">
              Routes are loading. Please refresh in a moment, or search from the{" "}
              <Link href="/" className="font-bold text-brand hover:underline">
                home page
              </Link>
              .
            </p>
          ) : (
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {groups.map((group) => (
                <section key={group.name} className="rounded-2xl border border-line bg-white p-5">
                  <h2 className="text-[16px] font-extrabold text-ink-strong">Buses from {group.name}</h2>
                  <ul className="mt-3 divide-y divide-[#f1f5f9]">
                    {group.routes.map((route) => (
                      <li key={route.destinationId}>
                        <Link
                          href={routePath(route.originId, route.destinationId)}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px] hover:text-brand"
                        >
                          <span className="font-bold text-[#334155]">
                            {route.originName} to {route.destinationName}
                          </span>
                          <span className="font-semibold text-muted-txt">
                            from {formatMoney(route.fromPriceCents, route.currency)} ·{" "}
                            {formatDuration(route.durationMin)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {operators.length > 0 && (
            <section className="mt-8 rounded-2xl border border-line bg-white p-5">
              <h2 className="text-[16px] font-extrabold text-ink-strong">Bus companies</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {operators.map((operator) => (
                  <li key={operator.id}>
                    <Link
                      href={`/operator/${operator.urlSlug}`}
                      className="inline-block rounded-full border border-line px-3 py-1 text-[13px] font-semibold text-brand hover:bg-[#f8fafc]"
                    >
                      {operator.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
