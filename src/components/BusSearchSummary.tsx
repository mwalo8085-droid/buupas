interface BusSearchSummaryProps {
  resultCount: number;
}

export default function BusSearchSummary({ resultCount }: BusSearchSummaryProps) {
  return (
    <div className="mb-4 mt-6 flex items-center justify-between gap-4">
      <p className="text-[14px] font-bold text-[#334155]">
        {resultCount} bus{resultCount === 1 ? "" : "es"} available
      </p>
    </div>
  );
}
