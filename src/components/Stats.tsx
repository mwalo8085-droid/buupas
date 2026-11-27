import type { Stat } from "@/types";

const STATS: Stat[] = [
  { label: "Customers", value: "2.5M+", caption: "Total customers." },
  { label: "Buses", value: "1250+", caption: "Total buses in operations" },
  { label: "Routes", value: "800+", caption: "Total routes covered" },
  { label: "Tickets", value: "9M+", caption: "Bus tickets sold" },
];

export default function Stats() {
  return (
    <section className="bg-white py-5 lg:py-10">
      <div className="mx-auto flex w-full max-w-[1320px] flex-col sm:flex-row sm:flex-wrap">
        {STATS.map(({ label, value, caption }) => (
          <div key={label} className="w-full px-[15px] py-4 text-center sm:w-1/2 lg:w-1/4">
            <h5 className="my-2.5 text-[14px] font-bold leading-[15.4px] tracking-[0.33px] text-[#252a31]">
              {label}
            </h5>
            <h2 className="my-2.5 text-[38px] lg:my-5 font-bold leading-[1.1] tracking-[0.33px] text-brand lg:text-[45px]">
              {value}
            </h2>
            <p className="mb-2.5 text-[15px] font-medium leading-[25.5px] text-[#252a31]">{caption}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
