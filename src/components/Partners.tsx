import type { Partner } from "@/types";

const PARTNERS: Partner[] = [
  { file: "easycoach", alt: "Easy Coach", h: 46 },
  { file: "greenline", alt: "Greenline", h: 70 },
  { file: "abuya", alt: "Abuya", h: 65 },
  { file: "teamswat", alt: "Team Swat", h: 65 },
  { file: "baretum", alt: "Baretum", h: 60 },
  { file: "abandu", alt: "Abandu", h: 60 },
  { file: "fillers", alt: "Fillers", h: 50 },
  { file: "pride", alt: "Pride", h: 40 },
  { file: "ambasaliner", alt: "Ambasaliner", h: 60 },
  { file: "janamexpress", alt: "Janam Express", h: 70 },
  { file: "bluenile", alt: "Bluenile", h: 40 },
  { file: "taran", alt: "2NK Shuttle", h: 80 },
  { file: "climax", alt: "Climax", h: 60 },
  { file: "soores", alt: "Soores", h: 50 },
  { file: "mombasaways", alt: "Mombasa Ways", h: 70 },
  { file: "2nk", alt: "2NK Shuttle", h: 25 },
  { file: "classic", alt: "Classic Shuttle", h: 55 },
  { file: "moyaleraha", alt: "Pride Shuttle", h: 70 },
  { file: "decent_travel", alt: "Decent Travel", h: 55 },
  { file: "uwezo", alt: "Uwezo", h: 60 },
  { file: "jaberr_classic", alt: "Jaberr Classic", h: 70 },
  { file: "smartcoach", alt: "Smartcoach", h: 65 },
  { file: "promise", alt: "Promise", h: 70 },
  { file: "tcb", alt: "TCB", h: 80 },
  { file: "coolcars", alt: "Cool Cars", h: 40 },
  { file: "tawakal", alt: "Tawakal", h: 65 },
  { file: "winover", alt: "Winover", h: 75 },
  { file: "impala", alt: "Impala", h: 50 },
  { file: "periska", alt: "Periska", h: 35 },
  { file: "marangu", alt: "Marangu", h: 40 },
  { file: "transline", alt: "Transline", h: 55 },
  { file: "darexpress", alt: "Dare Express", h: 65 },
  { file: "prestige", alt: "Prestige", h: 40 },
  { file: "praxigon", alt: "Praxigon", h: 65 },
  { file: "lodwar", alt: "Lodwar", h: 65 },
  { file: "prince", alt: "Prince", h: 65 },
  { file: "sunton", alt: "Sunton", h: 65 },
  { file: "royaleagle", alt: "Royal Eagle", h: 60 },
];

export default function Partners() {
  return (
    <section className="bg-[#f7f7f9] px-4 pb-4 pt-6">
      <header className="mb-2 text-center">
        <h2 className="mb-1 text-[20px] font-extrabold leading-[22px] tracking-[0.6px] text-[#1a1a2e]">
          Our Partners
        </h2>
        <p className="mt-2.5 text-[15px] font-medium leading-[26px] text-[#252a31] opacity-45 sm:text-[20px] sm:leading-[34px]">
          These bus operators trust us.
          <br className="hidden sm:block" /> We sell their tickets all in one place.
        </p>
      </header>

      <ul className="mx-auto grid w-full max-w-[1320px] grid-cols-2 gap-[10px] px-[10px] sm:grid-cols-3 lg:grid-cols-4">
        {PARTNERS.map(({ file, alt, h }) => (
          <li
            key={file}
            className="flex h-[84px] items-center justify-center overflow-hidden rounded-xl border border-[#ebebeb] bg-white p-[2px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/images/partners/${file}.webp`}
              alt={alt}
              loading="lazy"
              style={{ height: h }}
              className="w-auto max-w-full object-contain"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
