import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { formatDepartureTime, routeFaq, routeHeading } from "@/lib/seo-copy";
import { formatDuration, formatMoney } from "@/lib/format";
import { absoluteUrl, routePath } from "@/lib/site";
import type { RouteDeparture, SeoOperator, SeoRoute } from "@/server/services/seo";

/**
 * Indexable, human-readable content under the live results. The results themselves change by
 * date and are loaded per request, so this block gives Google stable, relevant text to rank the
 * page for "<from> to <to> bus", and gives travellers the answers they search for before booking.
 * Everything here comes from the platform's own routes, schedules and operators.
 */
export default function RouteSeoContent({
  route,
  operators,
  departures,
  related,
}: {
  route: SeoRoute;
  operators: SeoOperator[];
  departures: RouteDeparture[];
  related: SeoRoute[];
}) {
  const departureTimes = [...new Set(departures.map((departure) => departure.departTime))];
  const faq = routeFaq(
    route,
    operators.map((operator) => operator.name),
    departureTimes,
  );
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
        {routeHeading(route)}: fares, times and bus companies
      </h2>
      <p className="mt-2">
        Book a bus from {route.originName} to {route.destinationName} online with BuuPass. The trip covers
        {route.distanceKm ? ` roughly ${route.distanceKm} km and` : ""} takes about{" "}
        {formatDuration(route.durationMin)}. Fares start from{" "}
        {formatMoney(route.fromPriceCents, route.currency)} across {route.operatorCount} bus{" "}
        {route.operatorCount === 1 ? "company" : "companies"}. Choose your seat and book as a guest, with no
        account needed.
      </p>
      <p className="mt-4">
        <a
          href="#available-buses"
          className="inline-flex h-11 items-center rounded-xl bg-brand px-5 text-[14px] font-extrabold text-white shadow-[0_8px_18px_rgba(207,34,100,0.2)] hover:opacity-95"
        >
          See buses and choose your seat
        </a>
      </p>

      {departures.length > 0 && (
        <>
          <h3 className="mt-6 text-[16px] font-extrabold text-ink-strong">
            {route.originName} to {route.destinationName} departure times and fares
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse text-left text-[13px]">
              <caption className="sr-only">
                Scheduled departures from {route.originName} to {route.destinationName}
              </caption>
              <thead>
                <tr className="border-b border-line text-[12px] uppercase tracking-wide text-muted-txt">
                  <th scope="col" className="py-2 pr-3 font-bold">Departs</th>
                  <th scope="col" className="py-2 pr-3 font-bold">Bus company</th>
                  <th scope="col" className="py-2 pr-3 font-bold">Class</th>
                  <th scope="col" className="py-2 text-right font-bold">Fare from</th>
                </tr>
              </thead>
              <tbody>
                {departures.slice(0, 40).map((departure) => (
                  <tr
                    key={`${departure.operatorUrlSlug}-${departure.departTime}`}
                    className="border-b border-[#f1f5f9]"
                  >
                    <td className="py-2 pr-3 font-bold text-ink-strong">
                      {formatDepartureTime(departure.departTime)}
                    </td>
                    <td className="py-2 pr-3">
                      <Link
                        href={`/operator/${departure.operatorUrlSlug}`}
                        className="font-semibold text-brand hover:underline"
                      >
                        {departure.operatorName}
                      </Link>
                    </td>
                    <td className="py-2 pr-3">{departure.busClass}</td>
                    <td className="py-2 text-right font-semibold text-ink-strong">
                      {formatMoney(departure.priceCents, departure.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[12px] text-muted-txt">
            Fares and seat availability depend on the date you travel. Pick a date above to see what is on sale.
          </p>
        </>
      )}

      {operators.length > 0 && (
        <>
          <h3 className="mt-6 text-[16px] font-extrabold text-ink-strong">
            Bus companies from {route.originName} to {route.destinationName}
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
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
      <p className="mt-4">
        New to booking online?{" "}
        <Link href="/how-to-book-a-bus-ticket" className="font-bold text-brand hover:underline">
          See how to book a bus ticket online in Kenya
        </Link>
        .
      </p>

      {related.length > 0 && (
        <>
          <h3 className="mt-6 text-[16px] font-extrabold text-ink-strong">Related bus routes</h3>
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
