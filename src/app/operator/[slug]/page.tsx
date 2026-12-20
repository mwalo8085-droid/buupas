import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import ScrollHeader from "@/components/ScrollHeader";
import { formatDuration, formatMoney } from "@/lib/format";
import Breadcrumbs from "@/components/Breadcrumbs";
import { pageMetadata } from "@/lib/metadata";
import { absoluteUrl, routePath, truncate } from "@/lib/site";
import {
  getSeoOperator,
  listOperatorRoutes,
  type SeoOperator,
  type SeoRoute,
} from "@/server/services/seo";

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string): Promise<{ operator: SeoOperator; routes: SeoRoute[] } | null> {
  try {
    const operator = await getSeoOperator(slug);
    if (!operator) return null;
    return { operator, routes: await listOperatorRoutes(operator.id) };
  } catch (error) {
    console.error("operator page: could not load operator", error);
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Bus company", robots: { index: false, follow: true } };

  const { operator, routes } = data;
  const title = `${operator.name} Bus Tickets – Routes & Fares`;
  const places = [...new Set(routes.flatMap((route) => [route.originName, route.destinationName]))].slice(0, 5);
  const description = truncate(
    `Book ${operator.name} bus tickets online.${
      routes.length > 0
        ? ` ${operator.name} runs ${routes.length} ${routes.length === 1 ? "route" : "routes"} including ${places.join(", ")}.`
        : ""
    } Compare fares, pick your seat and book without an account.`,
  );

  return pageMetadata({ title, description, path: `/operator/${operator.urlSlug}` });
}

export default async function OperatorPage({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();

  const { operator, routes } = data;

  // `/operator/BLUENILE` and `/operator/Greenline%20safaris` still work, but permanently point
  // to the one clean URL so Google only ever sees (and the sitemap only lists) that version.
  if (slug !== operator.urlSlug) permanentRedirect(`/operator/${operator.urlSlug}`);

  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Bus tickets", href: "/buses" },
    { name: operator.name, href: `/operator/${operator.urlSlug}` },
  ];

  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((crumb, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: crumb.name,
            item: absoluteUrl(crumb.href),
          })),
        }}
      />
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container">
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-ink-strong">
            {operator.name} bus booking
          </h1>
          <p className="mt-2 max-w-[720px] text-[14px] leading-6 text-muted-txt">
            Book {operator.name} bus tickets online with BuuPass. Choose a route below to see departure
            times and fares, then pick your seat. No account is needed.
          </p>

          <section className="mt-6 rounded-2xl border border-line bg-white p-5">
            <h2 className="text-[16px] font-extrabold text-ink-strong">
              {operator.name} routes and fares
            </h2>
            {routes.length === 0 ? (
              <p className="mt-3 text-[14px] text-muted-txt">
                No routes are on sale right now. Please check back soon.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#f1f5f9]">
                {routes.map((route) => (
                  <li key={`${route.originId}-${route.destinationId}`}>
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
            )}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
