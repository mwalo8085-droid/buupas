import Link from "next/link";
import type { Destination } from "@/types";
import { routePath } from "@/lib/site";
import { listRoutesFromCity } from "@/server/services/seo";

const DESTINATIONS: Destination[] = [
  { city: "Kisumu", country: "Kenya", image: "kisumu", span: 5 },
  { city: "Kitale", country: "Kenya", image: "kitale", span: 3 },
  { city: "Bungoma", country: "Kenya", image: "bungoma", span: 4 },
  { city: "Kampala", country: "Uganda", image: "kampala", span: 4 },
  { city: "Mombasa", country: "Kenya", image: "mombasa", span: 5 },
  { city: "Busia", country: "Kenya", image: "busia", span: 3 },
];

const SPAN: Record<Destination["span"], string> = {
  3: "lg:col-span-3",
  4: "lg:col-span-4",
  5: "lg:col-span-5",
};

/** Ids of the cities people can actually book a bus to from Nairobi right now. */
async function bookableFromNairobi(): Promise<Set<string> | null> {
  try {
    const routes = await listRoutesFromCity("nairobi", 100);
    return new Set(routes.map((route) => route.destinationId));
  } catch (error) {
    console.error("Destinations: could not load routes", error);
    return null;
  }
}

export default async function Destinations() {
  const bookable = await bookableFromNairobi();

  return (
    <section className="bg-white py-6">
      <div className="mx-auto w-full max-w-[1320px] px-[15px]">
        <header className="mb-[26px] text-left">
          <h2 className="mb-2 text-[22px] font-medium leading-7 tracking-[0.33px] text-[#252a31]">
            Top Destinations
          </h2>
          <p className="text-[15px] font-medium leading-[25.5px] text-[#252a31]/70">
            These destinations are popular among travelers like you
          </p>
        </header>

        <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2 lg:grid-cols-12">
          {DESTINATIONS.map(({ city, country, image, span }) => {
            const id = city.toLowerCase().replace(/\s+/g, "-");
            // Only link to a route page when buses really run there. A card for a city with no
            // route stays visible but is not a link, so nobody lands on an empty page.
            const hasRoute = bookable === null || bookable.has(id);
            const cardClass = `city-card group relative h-[220px] overflow-hidden rounded-[3px] sm:h-[260px] lg:h-[297px] ${SPAN[span]}`;
            const card = (
              <>
              <div
                className="city-media absolute inset-0 z-[1] bg-cover bg-center"
                style={{ backgroundImage: `url(/images/cities/${image}.webp)` }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 z-[2] bg-black/0 transition-colors duration-300 group-hover:bg-black/10"
              />
              <div className="absolute inset-x-0 bottom-0 z-[5] bg-[linear-gradient(rgba(0,0,0,0.01),rgba(0,0,0,0.7))] px-[30px] pb-[30px] pt-[120px]">
                <h3 className="text-[19px] font-normal leading-6 tracking-[0.33px] text-white">
                  {city}
                </h3>
                <p className="mt-2.5 text-[13px] font-bold leading-[22px] text-white opacity-[0.66]">
                  {country}
                </p>
              </div>
              </>
            );
            return hasRoute ? (
              <Link
                key={city}
                href={routePath("nairobi", id)}
                aria-label={`Bus tickets from Nairobi to ${city}`}
                className={cardClass}
              >
                {card}
              </Link>
            ) : (
              <div key={city} className={cardClass}>
                {card}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
