import InfoPage from "@/components/InfoPage";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";
import { listSeoOperators, listSeoRoutes } from "@/server/services/seo";

export const revalidate = 3600;

export const metadata = pageMetadata({
  title: "About Us – Online Bus Booking in Kenya",
  description:
    "BuuPass lets you compare bus companies, fares and departure times across Kenya and East Africa, and book your seat online without an account.",
  path: "/about-us",
});

async function counts() {
  try {
    const [routes, operators] = await Promise.all([listSeoRoutes(), listSeoOperators()]);
    return { routes: routes.length, operators: operators.length };
  } catch {
    return null;
  }
}

export default async function AboutPage() {
  const stats = await counts();

  return (
    <InfoPage
      title="About BuuPass"
      intro="BuuPass is an online booking platform for bus travel in Kenya and East Africa."
      crumbs={[
        { name: "Home", href: "/" },
        { name: "About us", href: "/about-us" },
      ]}
    >
      <h2>What we do</h2>
      <p>
        BuuPass brings bus companies together in one place. You search a route, compare the available buses,
        departure times and fares, choose your seat and book online. You do not need to create an account to
        book a bus ticket.
      </p>
      {stats && stats.routes > 0 && (
        <p>
          Right now you can book {stats.routes} bus routes with {stats.operators} bus{" "}
          {stats.operators === 1 ? "company" : "companies"} on this site. See them all on the{" "}
          <Link href="/buses">bus routes page</Link>.
        </p>
      )}

      <h2>How it works</h2>
      <p>
        The buses are run by the bus companies listed on each route. They set their own schedules and fares, and
        BuuPass provides the booking platform where you can see them side by side. Read the{" "}
        <Link href="/how-to-book-a-bus-ticket">step-by-step guide to booking a bus ticket online</Link> to see
        the whole process.
      </p>

      <h2>More than buses</h2>
      <p>
        You can also browse <Link href="/hotels/home">hotels</Link> and <Link href="/tours">tours</Link> from the
        same site.
      </p>

      <h2>Get in touch</h2>
      <p>
        Questions about a booking or about working with BuuPass? Visit the <Link href="/contact-us">contact page</Link>.
      </p>
    </InfoPage>
  );
}
