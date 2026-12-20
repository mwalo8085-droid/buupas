import Link from "next/link";
import InfoPage from "@/components/InfoPage";
import { pageMetadata } from "@/lib/metadata";
import { routePath } from "@/lib/site";
import { listPopularRoutes, type SeoRoute } from "@/server/services/seo";

export const revalidate = 3600;

export const metadata = pageMetadata({
  title: "How to Book a Bus Ticket Online in Kenya – Step by Step",
  description:
    "A simple guide to booking a bus ticket online in Kenya: search your route, compare buses, pick your seat, pay and keep your booking link. No account needed.",
  path: "/how-to-book-a-bus-ticket",
});

const FAQ = [
  {
    question: "Do I need an account to book a bus ticket?",
    answer:
      "No. You can book as a guest with just passenger names and a phone number. You do not need to sign up or log in.",
  },
  {
    question: "How long are my seats held?",
    answer:
      "Seats are held for 15 minutes after you confirm your booking. If payment is not completed in that time, the hold expires and the seats are released for other travellers.",
  },
  {
    question: "Can I cancel my booking?",
    answer:
      "Yes. Open your booking page and choose Cancel booking. Cancelling releases the held seats. For a change or a refund, contact us with your booking reference.",
  },
  {
    question: "What if I lose my booking link?",
    answer:
      "Contact us with your booking reference (it starts with BP-) and the phone number you booked with, and we will help you.",
  },
];

async function popularRoutes(): Promise<SeoRoute[]> {
  try {
    return await listPopularRoutes(8);
  } catch {
    return [];
  }
}

export default async function HowToBookPage() {
  const routes = await popularRoutes();

  return (
    <InfoPage
      title="How to book a bus ticket online in Kenya"
      intro="Booking a bus ticket with BuuPass takes a few minutes and you do not need an account. Here is how it works."
      crumbs={[
        { name: "Home", href: "/" },
        { name: "How to book a bus ticket", href: "/how-to-book-a-bus-ticket" },
      ]}
      extraJsonLd={[
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: { "@type": "Answer", text: item.answer },
          })),
        },
      ]}
    >
      <h2>Booking steps</h2>
      <ol>
        <li>
          <b>Search your journey.</b> Enter where you are leaving from, where you are going and your travel date
          on the <Link href="/">home page</Link>, or open a route page directly, for example from the list below.
        </li>
        <li>
          <b>Compare the buses.</b> Each result shows the bus company, departure and arrival times, journey
          length and the fare per seat. Use the filters to narrow by bus company, time of day or seat type.
        </li>
        <li>
          <b>Choose your seat.</b> Select <b>Select seat</b> on the bus you like and pick your seat on the seat
          map.
        </li>
        <li>
          <b>Enter passenger details.</b> Add the passenger names and a phone number we can reach you on.
        </li>
        <li>
          <b>Confirm your booking.</b> You receive a booking reference that starts with BP- and your seats are
          held for 15 minutes.
        </li>
        <li>
          <b>Pay.</b> Follow the payment instructions on your booking page. Your booking is confirmed once your
          payment is received.
        </li>
        <li>
          <b>Keep your booking link.</b> Bookmark the link you land on after booking: it is how you reopen the
          booking as a guest. Keep it private.
        </li>
      </ol>

      {routes.length > 0 && (
        <>
          <h2>Popular bus routes</h2>
          <ul>
            {routes.map((route) => (
              <li key={`${route.originId}-${route.destinationId}`}>
                <Link href={routePath(route.originId, route.destinationId)}>
                  {route.originName} to {route.destinationName} bus tickets
                </Link>
              </li>
            ))}
          </ul>
          <p>
            See <Link href="/buses">all bus routes and companies</Link>.
          </p>
        </>
      )}

      <h2>Frequently asked questions</h2>
      {FAQ.map((item) => (
        <div key={item.question}>
          <h3>{item.question}</h3>
          <p>{item.answer}</p>
        </div>
      ))}
      <p>
        Still stuck? <Link href="/contact-us">Contact us</Link>.
      </p>
    </InfoPage>
  );
}
