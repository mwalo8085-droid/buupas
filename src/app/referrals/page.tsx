import InfoPage from "@/components/InfoPage";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";

// Not in the sitemap and not indexed: there is no referral programme text to publish yet.
export const metadata = pageMetadata({
  title: "Refer & Earn",
  description: "Referral and promotion details for BuuPass customers.",
  path: "/referrals",
  noindex: true,
});

export default function ReferralsPage() {
  return (
    <InfoPage
      title="Refer & Earn"
      crumbs={[
        { name: "Home", href: "/" },
        { name: "Refer & Earn", href: "/referrals" },
      ]}
    >
      <p>
        Referral and promotion details are not published on this page yet. For current offers, please{" "}
        <Link href="/contact-us">contact us</Link> or follow BuuPass on social media.
      </p>
    </InfoPage>
  );
}
