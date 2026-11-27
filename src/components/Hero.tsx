import { BusHeroArt } from "@/components/icons";

export default function Hero() {
  return (
    <section
      aria-label="Book bus tickets across Kenya"
      className="relative h-[283px] overflow-hidden bg-[radial-gradient(120%_80%_at_100%_0%,rgba(207,34,100,0.28),rgba(207,34,100,0)_55%),linear-gradient(172deg,#0f1230,#161a40_55%,#1b1745)] lg:h-[420px]"
    >
      <div aria-hidden="true" className="pointer-events-none absolute right-[20px] top-[-20px] hidden h-[374px] w-[374px] lg:block">
        <BusHeroArt className="h-full w-full" />
      </div>

      <div className="relative z-[1] flex h-full flex-col gap-3 px-4 pt-[86px] lg:px-[120px] lg:pt-[85px]">
        <p className="text-[12px] font-semibold uppercase leading-[18px] tracking-[3.6px] text-white/70">
          Why pay more to travel?
        </p>
        <p
          role="heading"
          aria-level={1}
          className="max-w-[620px] text-[22px] font-extrabold leading-[29px] tracking-[-0.4px] text-white lg:max-w-[500px] lg:text-[40px] lg:leading-[44px] xl:max-w-[620px]"
        >
          Book bus tickets across Kenya at the best fares
        </p>
      </div>
    </section>
  );
}
