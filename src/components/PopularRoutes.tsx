import Link from "next/link";
import { formatDuration, formatMoney } from "@/lib/format";
import { routePath } from "@/lib/site";
import { listPopularRoutes, type SeoRoute } from "@/server/services/seo";

async function load(limit: number): Promise<SeoRoute[]> {
  try {
    return await listPopularRoutes(limit);
  } catch (error) {
    console.error("PopularRoutes: could not load routes", error);
    return [];
  }
}

/**
 * Crawlable links to the route pages. Google discovers and ranks "Nairobi to Kisumu bus"
 * pages mostly through plain internal links like these, so they live on the home page.
 */
export default async function PopularRoutes({ limit = 12 }: { limit?: number }) {
  const routes = await load(limit);
  if (routes.length === 0) return null;

  return (
    <section className="bg-white py-6" aria-labelledby="popular-routes-heading">
      <div className="mx-auto w-full max-w-[1320px] px-[15px]">
        <header className="mb-[22px] text-left">
          <h2
            id="popular-routes-heading"
            className="mb-2 text-[22px] font-medium leading-7 tracking-[0.33px] text-[#252a31]"
          >
            Popular bus routes
          </h2>
          <p className="text-[15px] font-medium leading-[25.5px] text-[#252a31]/70">
            Compare bus companies and book your seat in minutes
          </p>
        </header>

        <ul className="grid grid-cols-1 gap-[10px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {routes.map((route) => (
            <li key={`${route.originId}-${route.destinationId}`}>
              <Link
                href={routePath(route.originId, route.destinationId)}
                className="block rounded-[6px] border border-[#ececec] px-4 py-3.5 transition-colors hover:border-brand"
              >
                <span className="block text-[15px] font-semibold text-[#252a31]">
                  {route.originName} to {route.destinationName} bus
                </span>
                <span className="mt-1 block text-[13px] font-medium text-[#252a31]/70">
                  From {formatMoney(route.fromPriceCents, route.currency)} · {formatDuration(route.durationMin)}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-[13px] font-semibold">
          <Link href="/buses" className="text-brand hover:underline">
            See all bus routes and companies →
          </Link>
        </p>
      </div>
    </section>
  );
}
