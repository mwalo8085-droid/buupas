import InfoPage from "@/components/InfoPage";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "What personal information BuuPass collects when you book, why we need it, who it is shared with and how to contact us about it.",
  path: "/privacy-policy",
});

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy Policy"
      intro="Last updated 20 December 2026. This page explains what information we collect when you use BuuPass and what we do with it."
      crumbs={[
        { name: "Home", href: "/" },
        { name: "Privacy policy", href: "/privacy-policy" },
      ]}
    >
      <h2>Information we collect</h2>
      <ul>
        <li>
          <b>Booking details:</b> the names and phone numbers you enter for passengers and for the booking
          contact, your selected seats, route, travel dates and booking status. Hotel bookings also include your
          stay details.
        </li>
        <li>
          <b>Account details:</b> if you create an account, the details you register with and your booking
          history.
        </li>
        <li>
          <b>Payment records:</b> the status and amount of payments made against a booking.
        </li>
        <li>
          <b>Messages:</b> anything you send us when you ask for help, for example over WhatsApp.
        </li>
      </ul>

      <h2>How we use it</h2>
      <p>
        We use this information to make and manage your booking, to show it to you on your booking page, to
        contact you about it, to take and record payment, and to help you when you ask for support.
      </p>

      <h2>Who sees it</h2>
      <p>
        The bus company, hotel or tour provider you book with receives the booking details it needs to carry out
        your journey or stay, such as passenger names, phone numbers and seats. Your booking is private to you:
        guest bookings can only be opened with the private link given when you booked.
      </p>

      <h2>Storage on your device</h2>
      <p>
        When you book as a guest, your browser keeps your booking link details so you can reopen the booking. If
        you sign in, a sign-in cookie keeps you signed in. You can clear both in your browser settings.
      </p>

      <h2>Your choices</h2>
      <p>
        To ask about the information we hold about you, or to ask us to correct it, <Link href="/contact-us">contact us</Link>{" "}
        and include your booking reference.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy, the updated version and its date will appear on this page. See also our <Link href="/terms-and-conditions">Terms and Conditions</Link>.</p>
    </InfoPage>
  );
}
