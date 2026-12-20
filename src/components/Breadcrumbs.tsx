import Link from "next/link";

export type Crumb = { name: string; href: string };

/** Visible breadcrumb trail. The last item is the current page and is not a link. */
export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="py-3 text-[12.5px] font-semibold text-muted-txt">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={item.href} className="flex items-center gap-1.5">
              {isLast ? (
                <span aria-current="page" className="text-[#334155]">
                  {item.name}
                </span>
              ) : (
                <>
                  <Link href={item.href} className="text-brand hover:underline">
                    {item.name}
                  </Link>
                  <span aria-hidden="true">›</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
