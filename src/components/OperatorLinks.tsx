import Link from "next/link";
import { listSeoOperators, type SeoOperator } from "@/server/services/seo";

async function load(): Promise<SeoOperator[]> {
  try {
    return await listSeoOperators(10);
  } catch (error) {
    console.error("OperatorLinks: could not load operators", error);
    return [];
  }
}

export default async function OperatorLinks() {
  const operators = await load();
  if (operators.length === 0) return null;

  return (
    <nav
      aria-label="Book by bus operator"
      className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 px-4 py-5 text-[13px] leading-[22px]"
    >
      <span className="text-[#888888]">Book online:</span>
      {operators.map(({ urlSlug, name }) => (
        <Link
          key={urlSlug}
          href={`/operator/${urlSlug}`}
          className="font-semibold text-brand transition-opacity hover:opacity-75"
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
