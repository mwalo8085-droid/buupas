import type { Metadata } from "next";
import { SITE_NAME, absoluteUrl } from "./site";

export const DEFAULT_OG_IMAGE = {
  url: "/images/brand/og-image.png",
  width: 1200,
  height: 630,
  alt: "BuuPass – book bus tickets across Kenya and East Africa",
};

type PageMetadataInput = {
  title: string;
  /** Use the title exactly as written instead of appending " | BuuPass". */
  absoluteTitle?: boolean;
  description: string;
  /** Path of the canonical URL, e.g. `/buses/nairobi-to-mombasa`. */
  path: string;
  noindex?: boolean;
  image?: { url: string; width?: number; height?: number; alt?: string };
};

/**
 * One place that builds a page's title, description, canonical, Open Graph and Twitter tags.
 *
 * Next.js replaces (not merges) `openGraph` when a page sets its own, so a page that only set a
 * title used to inherit the home page's og:url and lose its share image. Building every page
 * through this helper keeps all the tags consistent.
 */
export function pageMetadata(input: PageMetadataInput): Metadata {
  const canonical = absoluteUrl(input.path);
  const socialTitle = input.absoluteTitle ? input.title : `${input.title} | ${SITE_NAME}`;
  const image = input.image ?? DEFAULT_OG_IMAGE;

  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: { canonical },
    ...(input.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: socialTitle,
      description: input.description,
      url: canonical,
      siteName: SITE_NAME,
      locale: "en_KE",
      type: "website",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: input.description,
      images: [image.url],
    },
  };
}
