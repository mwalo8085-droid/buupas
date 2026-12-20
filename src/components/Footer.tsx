import type { FooterColumn } from "@/types";
import Link from "next/link";
import { FacebookIcon, InstagramIcon, XIcon } from "@/components/icons";
import { routePath } from "@/lib/site";
import { listPopularRoutes, listSeoOperators } from "@/server/services/seo";

const COLUMNS: FooterColumn[] = [
  {
    title: "The Company",
    links: [
      { label: "About the Company", href: "/about-us" },
      { label: "Contact us", href: "/contact-us" },
      { label: "Terms & Conditions", href: "/terms-and-conditions" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "How to book a bus ticket", href: "/how-to-book-a-bus-ticket" },
      { label: "All bus routes", href: "/buses" },
      { label: "Blog", href: "https://blog.buupass.com/" },
    ],
  },
  {
    title: "Our Products",
    links: [
      { label: "BMS", href: "https://blog.buupass.com/2024/11/27/revolutionizing-bus-operations-with-the-buupass-bus-management-system/" },
      { label: "Parcel", href: "https://blog.buupass.com/2024/11/28/the-buupass-parcel-management-system-pms/" },
    ],
  },
];

/** Route and operator links come from the database so they always point at real pages. */
async function loadDynamicColumns(): Promise<FooterColumn[]> {
  try {
    const [routes, operators] = await Promise.all([listPopularRoutes(6), listSeoOperators(6)]);
    const columns: FooterColumn[] = [];
    if (routes.length > 0) {
      columns.push({
        title: "Top Routes",
        links: routes.map((route) => ({
          label: `${route.originName} - ${route.destinationName}`,
          href: routePath(route.originId, route.destinationId),
        })),
      });
    }
    if (operators.length > 0) {
      columns.push({
        title: "Bus Operators",
        links: operators.map((operator) => ({
          label: `${operator.name} online booking`,
          href: `/operator/${operator.urlSlug}`,
        })),
      });
    }
    return columns;
  } catch (error) {
    console.error("Footer: could not load routes/operators", error);
    return [];
  }
}

export default async function Footer() {
  const columns = [...COLUMNS, ...(await loadDynamicColumns())];
  return (
    <footer className="border-t border-[#f0f0f0] bg-white pb-10 pt-5">
      <div className="mx-auto w-full max-w-[1200px] px-4">
        <div className="flex flex-col gap-8 lg:flex-row lg:gap-0">
          <div className="w-full lg:w-[200px]">
            <Link href="/" className="inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/brand/buupass-wordmark.svg"
                alt="BuuPass"
                width={150}
                height={34}
                className="h-[34px] w-[150px]"
              />
            </Link>
            <div className="mt-5 flex items-center gap-4 text-[#a81950]">
              <a href="https://www.instagram.com/buupass/?hl=en" aria-label="BuuPass on Instagram">
                <InstagramIcon className="h-6 w-6" />
              </a>
              <a href="https://twitter.com/buupass?lang=en" aria-label="BuuPass on X (formerly Twitter)">
                <XIcon className="h-6 w-6" />
              </a>
              <a href="https://www.facebook.com/BuuPass/" aria-label="BuuPass on Facebook">
                <FacebookIcon className="h-6 w-6" />
              </a>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-8 sm:grid-cols-4 lg:w-[1000px] lg:gap-0">
            {columns.map((col) => (
              <div key={col.title}>
                <h5 className="mb-[15px] text-[12px] font-bold uppercase leading-5 tracking-[0.33px] text-[#252a31]">
                  {col.title}
                </h5>
                <ul className="text-[13px] font-medium leading-[28.8px] text-[#333]">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a
                        href={l.href}
                        className="transition-colors hover:text-brand"
                      >
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
