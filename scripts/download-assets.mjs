// Downloads every image/font asset used by buupass.com into public/.
import fs from "node:fs/promises";
import path from "node:path";

const SITE = "https://buupass.com";
const LOGOS = "https://buupassclientlogos.blob.core.windows.net/logo";
const STATIC = "https://buupassstatic.blob.core.windows.net/marketplace/assets/brands";

const files = [
  // brand
  [`${SITE}/assets/img/company1/buupass-lg.webp`, "images/brand/buupass-lg.webp"],
  [`${SITE}/assets/img/company1/logo.png`, "images/brand/logo.png"],
  [`${SITE}/assets/img/company1/favicon.png`, "seo/favicon.png"],
  // payment badges
  [`${STATIC}/mpesa.webp`, "images/brands/mpesa.webp"],
  [`${STATIC}/airtel.webp`, "images/brands/airtel.webp"],
  [`${STATIC}/paystack-mastercard.png`, "images/brands/mastercard.png"],
  [`${STATIC}/paystack-visa.png`, "images/brands/visa.png"],
  // promo banners
  [
    "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/8087b6d5-28ed-4221-af4f-608abac20ac1.webp",
    "images/banners/banner-1.webp",
  ],
  [
    "https://buupassstatic.blob.core.windows.net/marketplaceapi/banners/eedd2557-929e-4519-97e3-1a9ead0c89ea.webp",
    "images/banners/banner-2.webp",
  ],
  // feature icons
  [`${SITE}/assets/img/company1/payments.webp`, "images/features/payments.webp"],
  [`${SITE}/assets/img/company1/support.webp`, "images/features/support.webp"],
  [`${SITE}/assets/img/company1/convenience.webp`, "images/features/convenience.webp"],
  // destinations
  ...["kisumu1", "kitale", "bungoma", "kampala", "mombasa", "busia"].map((n) => [
    `${SITE}/assets/img/cities/v2images/${n}.webp`,
    `images/cities/${n.replace("1", "")}.webp`,
  ]),
  // app download
  [`${SITE}/assets/img/company1/mobile_1.webp`, "images/app/mobile_1.webp"],
  [`${SITE}/assets/img/brands/play-market.webp`, "images/app/play-market.webp"],
  // partner logos
  ...[
    "easycoach","greenline","abuya","teamswat","baretum","abandu","fillers","pride","lolwe",
    "ambasaliner","janamexpress","bluenile","taran","climax","soores","mombasaways","2nk",
    "classic","moyaleraha","decent_travel","uwezo","jaberr_classic","smartcoach","promise",
    "tcb","coolcars","tawakal","winover","impala","periska","marangu","transline","darexpress",
    "prestige","praxigon","lodwar","prince","sunton","royaleagle",
  ].map((n) => [`${LOGOS}/${n}.webp`, `images/partners/${n}.webp`]),
];

async function get(url, dest) {
  const out = path.join("public", dest);
  await fs.mkdir(path.dirname(out), { recursive: true });
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Referer: SITE + "/" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await fs.writeFile(out, Buffer.from(await res.arrayBuffer()));
  return `${dest} (${(Number(res.headers.get("content-length")) / 1024).toFixed(0)}kb)`;
}

let ok = 0;
const failed = [];
for (let i = 0; i < files.length; i += 5) {
  const batch = files.slice(i, i + 5);
  const res = await Promise.allSettled(batch.map(([u, d]) => get(u, d)));
  res.forEach((r, j) => {
    if (r.status === "fulfilled") { ok++; console.log("ok", r.value); }
    else { failed.push(batch[j][0]); console.log("FAIL", batch[j][0], r.reason.message); }
  });
}
console.log(`\n${ok}/${files.length} downloaded; ${failed.length} failed`);
