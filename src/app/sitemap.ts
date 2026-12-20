import type { MetadataRoute } from "next";
import { absoluteUrl, routePath } from "@/lib/site";
import { listSeoHotels, listSeoOperators, listSeoRoutes } from "@/server/services/seo";

// Built from the live database on every request so new routes and operators appear
// without a redeploy. The query is tiny; Google only fetches the sitemap occasionally.
export const dynamic = "force-dynamic";

function lastModified(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Static pages carry no lastModified: an honest "unknown" beats a fake "today" that teaches
  // Google to ignore the field.
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/buses"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/hotels/home"), changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/tours"), changeFrequency: "weekly", priority: 0.5 },
    { url: absoluteUrl("/how-to-book-a-bus-ticket"), changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/about-us"), changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/contact-us"), changeFrequency: "monthly", priority: 0.4 },
    { url: absoluteUrl("/terms-and-conditions"), changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/privacy-policy"), changeFrequency: "yearly", priority: 0.2 },
  ];

  try {
    const [routes, operators, hotels] = await Promise.all([
      listSeoRoutes(),
      listSeoOperators(),
      listSeoHotels(),
    ]);

    for (const route of routes) {
      entries.push({
        url: absoluteUrl(routePath(route.originId, route.destinationId)),
        lastModified: lastModified(route.updatedAt),
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
    for (const operator of operators) {
      entries.push({
        url: absoluteUrl(`/operator/${operator.urlSlug}`),
        lastModified: lastModified(operator.updatedAt),
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
    for (const hotel of hotels) {
      entries.push({
        url: absoluteUrl(`/hotels/${hotel.slug}`),
        lastModified: lastModified(hotel.createdAt),
        changeFrequency: "weekly",
        priority: 0.5,
      });
    }
  } catch (error) {
    // Never let a database hiccup turn the sitemap into a 500: serve the static pages.
    console.error("sitemap: could not read routes/operators/hotels", error);
  }

  return entries;
}
