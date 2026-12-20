import InfoPage from "@/components/InfoPage";
import { pageMetadata } from "@/lib/metadata";
import { SOCIAL_PROFILES } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Contact Us – Help With Your Bus Booking",
  description:
    "Need help with a bus booking? Find out how to contact the BuuPass team, and what to include so we can find your booking quickly.",
  path: "/contact-us",
});

const SOCIAL_LABELS: Record<string, string> = {
  "facebook.com": "Facebook",
  "instagram.com": "Instagram",
  "twitter.com": "X (Twitter)",
};

function socialLabel(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return SOCIAL_LABELS[host] ?? host;
}

export default function ContactPage() {
  const whatsappDigits = (process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

  return (
    <InfoPage
      title="Contact BuuPass"
      intro="We are here to help with bookings, payments and travel questions."
      crumbs={[
        { name: "Home", href: "/" },
        { name: "Contact us", href: "/contact-us" },
      ]}
    >
      <h2>Help with a booking</h2>
      <p>
        Have your booking reference ready (it starts with <b>BP-</b>) together with the name and phone number you
        booked with. That lets us find your booking quickly.
      </p>
      <ul>
        {whatsappDigits.length >= 9 && (
          <li>
            <a href={`https://wa.me/${whatsappDigits}`} rel="noopener noreferrer" target="_blank">
              Message us on WhatsApp
            </a>
          </li>
        )}
        <li>
          <a href="https://buupass.com/contact-us.html" rel="noopener noreferrer" target="_blank">
            BuuPass contact page
          </a>{" "}
          for other ways to reach the team
        </li>
      </ul>

      <h2>Follow BuuPass</h2>
      <ul>
        {SOCIAL_PROFILES.map((url) => (
          <li key={url}>
            <a href={url} rel="noopener noreferrer me" target="_blank">
              {socialLabel(url)}
            </a>
          </li>
        ))}
      </ul>

      <h2>Lost your booking link?</h2>
      <p>
        Guest bookings are opened with the link shown right after you book. If you no longer have it, contact us
        with your booking reference and the phone number you used.
      </p>
    </InfoPage>
  );
}
