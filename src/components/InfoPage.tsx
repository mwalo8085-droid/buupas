import type { ReactNode } from "react";
import Breadcrumbs, { type Crumb } from "@/components/Breadcrumbs";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import ScrollHeader from "@/components/ScrollHeader";
import { absoluteUrl } from "@/lib/site";

/** Shared shell for the About, Contact, Terms, Privacy and guide pages. */
export default function InfoPage({
  title,
  intro,
  crumbs,
  children,
  extraJsonLd = [],
}: {
  title: string;
  intro?: string;
  crumbs: Crumb[];
  children: ReactNode;
  extraJsonLd?: Record<string, unknown>[];
}) {
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.href),
    })),
  };

  return (
    <>
      <ScrollHeader activeProduct="Buses" />
      <JsonLd data={[breadcrumbLd, ...extraJsonLd]} />
      <main className="min-h-screen bg-[#f8fafc] pb-16 pt-24">
        <div className="bp-container">
          <Breadcrumbs items={crumbs} />
          <article className="mx-auto max-w-[820px] rounded-2xl border border-line bg-white p-6 sm:p-8">
            <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-ink-strong">{title}</h1>
            {intro && <p className="mt-3 text-[15px] leading-7 text-muted-txt">{intro}</p>}
            <div
              className="text-[14.5px] leading-7 text-[#334155]
                [&_a]:font-bold [&_a]:text-brand [&_a:hover]:underline
                [&_h2]:mt-8 [&_h2]:text-[18px] [&_h2]:font-extrabold [&_h2]:text-ink-strong
                [&_h3]:mt-5 [&_h3]:text-[15px] [&_h3]:font-extrabold [&_h3]:text-ink-strong
                [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5
                [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5"
            >
              {children}
            </div>
          </article>
        </div>
      </main>
      <Footer />
    </>
  );
}
