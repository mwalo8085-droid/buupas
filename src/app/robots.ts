import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          // Private or transactional pages: nothing here should ever appear in search.
          "/api/",
          "/admin",
          "/admin-login",
          "/bookings/",
          "/buses/book/",
          // Endless search / date variations; the clean route pages are what we want indexed.
          "/buses/search",
          "/hotels/search",
          "/flights/search",
          "/search",
          "/main-nav",
          "/*?*onward=",
          "/*?*checkIn=",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
