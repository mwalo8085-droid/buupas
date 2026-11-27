const OPERATORS = [
  { label: "Easy Coach", slug: "easy-coach" },
  { label: "Mash Poa", slug: "mash-poa" },
  { label: "Greenline", slug: "greenline" },
  { label: "Mozaico", slug: "mozaico" },
  { label: "Climax", slug: "climax" },
  { label: "Abuya", slug: "abuya" },
  { label: "Moyale Star", slug: "moyale-star" },
];

export default function OperatorLinks() {
  return (
    <nav
      aria-label="Book by bus operator"
      className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 px-4 py-5 text-[13px] leading-[22px]"
    >
      <span className="text-[#888888]">Book online:</span>
      {OPERATORS.map(({ label, slug }) => (
        <a
          key={slug}
          href={`/operator/${slug}`}
          className="font-semibold text-brand transition-opacity hover:opacity-75"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
