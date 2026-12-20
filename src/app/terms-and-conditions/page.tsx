import InfoPage from "@/components/InfoPage";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Terms and Conditions",
  description:
    "The terms for booking bus tickets, hotels and tours through BuuPass: how bookings and seat holds work, payment, cancellations and your responsibilities.",
  path: "/terms-and-conditions",
});

export default function TermsPage() {
  return (
    <InfoPage
      title="Terms and Conditions"
      intro="Last updated 20 December 2026. By using this website to make a booking you agree to these terms."
      crumbs={[
        { name: "Home", href: "/" },
        { name: "Terms and conditions", href: "/terms-and-conditions" },
      ]}
    >
      <h2>Who provides the service</h2>
      <p>
        BuuPass is an online booking platform. Bus journeys are operated by the bus companies shown on each route,
        and hotels and tours are provided by the businesses named on their pages. BuuPass provides the website
        through which you search, choose and book.
      </p>

      <h2>Prices and availability</h2>
      <p>
        Fares, departure times and seat availability are set by the operators and are shown in Kenyan shillings
        (KES) unless stated otherwise. They can change until your booking is made. The total for your booking is
        shown on your booking page.
      </p>

      <h2>Making a booking</h2>
      <ul>
        <li>You can book as a guest. You do not need an account.</li>
        <li>Give accurate passenger names and a phone number we can reach you on.</li>
        <li>When you confirm a booking you receive a booking reference that starts with BP-.</li>
        <li>
          Seats are held for you for a limited time while you pay: 15 minutes for buses and 20 minutes for hotels.
          If payment is not completed in that time the hold expires and the seats are released.
        </li>
        <li>A booking is confirmed once your payment has been received. Your booking page shows its status.</li>
      </ul>

      <h2>Your booking link</h2>
      <p>
        After you book as a guest, you are given a private link to your booking. Anyone who has this link can view
        the booking and cancel it, so keep it to yourself. If you lose it, <Link href="/contact-us">contact us</Link>{" "}
        with your booking reference.
      </p>

      <h2>Changes and cancellations</h2>
      <p>
        You can cancel a pending or confirmed booking from your booking page, and cancelling releases the held
        seats. If you need a change or a refund, <Link href="/contact-us">contact us</Link> with your booking
        reference. Any refund is confirmed to you by BuuPass; please do not assume one until it has been.
      </p>

      <h2>Your responsibilities</h2>
      <p>
        Check your route, date, departure time and boarding point on your booking page before you travel, and
        arrive in good time. Follow the instructions of the operator and its staff during your journey.
      </p>

      <h2>Changes to these terms</h2>
      <p>We may update these terms. The version on this page, with its date, is the current one.</p>

      <h2>Questions</h2>
      <p>
        If anything here is unclear, please <Link href="/contact-us">get in touch</Link>. See also our{" "}
        <Link href="/privacy-policy">Privacy Policy</Link>.
      </p>
    </InfoPage>
  );
}
