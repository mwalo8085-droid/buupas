import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { routeFaq, routeHeading } from "@/lib/seo-copy";
import { formatDuration, formatMoney } from "@/lib/format";
import { absoluteUrl, routePath } from "@/lib/site";
import type { SeoOperator, SeoRoute } from "@/server/services/seo";

/**
 * Indexable, human-readable content under the live results. The results themselves change by
 * date and are loaded per request, so this block is what gives Google stable, relevant text
 * to rank the page for "<from> to <to> bus".
 */
export default function RouteSeoContent({
  route,
  operators,
  related,
}: {
  route: SeoRoute;
  operators: SeoOperator[];
  related: SeoRoute[];
}) {
  const faq = routeFaq(route, operators.map((operator) => operator.name));
  const path = routePath(route.originId, route.destinationId);

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Bus tickets", item: absoluteUrl("/buses") },
        {
          "@type": "ListItem",
          position: 3,
          name: `${route.originName} to ${route.destinationName}`,
          item: absoluteUrl(path),
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ];

  return (
    <section className="mt-10 rounded-2xl border border-line bg-white p-6 text-[14px] leading-6 text-[#334155]">
      <JsonLd data={structuredData} />

      <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-ink-strong">
        {routeHeading(route)}
      </h2>
      <p className="mt-2">
        Book a bus from {route.originName} to {route.destinationName} online with BuuPass. The trip covers
        {route.distanceKm ? ` roughly ${route.distanceKm} km and` : ""} takes about{" "}
        {formatDuration(route.durationMin)}. Fares start from{" "}
        {formatMoney(route.fromPriceCents, route.currency)} across {route.operatorCount} bus{" "}
        {route.operatorCount === 1 ? "company" : "companies"}. Choose your seat and book as a guest, with no
        account needed.
      </p>

      {operators.length > 0 && (
        <>
          <h3 className="mt-6 text-[16px] font-extrabold text-ink-strong">
            Bus companies from {route.originName} to {route.destinationName}
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {operators.map((operator) => (
              <li key={operator.id}>
                <Link
                  href={`/operator/${operator.slug}`}
                  className="inline-block rounded-full border border-line px-3 py-1 text-[13px] font-semibold text-brand hover:bg-[#f8fafc]"
                >
                  {operator.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3 className="mt-6 text-[16px] font-extrabold text-ink-strong">Frequently asked questions</h3>
      <dl className="mt-2 space-y-4">
        {faq.map((item) => (
          <div key={item.question}>
            <dt className="font-bold text-ink-strong">{item.question}</dt>
            <dd className="mt-0.5">{item.answer}</dd>
          </div>
        ))}
      </dl>

      {related.length > 0 && (
        <>
          <h3 className="mt-6 text-[16px] font-extrabold text-ink-strong">More bus routes</h3>
          <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <li key={`${item.originId}-${item.destinationId}`}>
                <Link
                  href={routePath(item.originId, item.destinationId)}
                  className="font-semibold text-brand hover:underline"
                >
                  {item.originName} to {item.destinationName} bus
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
