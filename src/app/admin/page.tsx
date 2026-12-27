import Link from "next/link";
import type { ReactElement } from "react";
import {
  ArrowRightIcon,
  BoltIcon,
  BusIcon,
  CalendarIcon,
  ChevronDownIcon,
  SearchIcon,
  UserIcon,
} from "@/components/icons";
import PaymentSetupPrompt from "@/components/PaymentSetupPrompt";
import { AdminBookingActivity, AdminDateGreeting } from "@/components/AdminClockedContent";
import { listAllBookings } from "@/server/services/bookings";
import { listAllUsers } from "@/server/auth";
import { searchRoutes } from "@/server/services/bus";
import { searchHotels } from "@/server/services/hotels";
import { formatMoney } from "@/lib/format";
import type { BookingDetail } from "@/types/api";

const navigation = [
  { label: "Overview", href: "/admin", active: true },
  { label: "Bookings", href: "/admin/bookings" },
  { label: "Bus network", href: "/admin/buses" },
  { label: "Bus routes", href: "/admin/routes" },
  { label: "Operators", href: "/admin/operators" },
  { label: "Schedules", href: "/admin/schedules" },
  { label: "Trains", href: "/admin/trains" },
  { label: "Hotels", href: "/admin/hotels" },
  { label: "Customers", href: "/admin/customers" },
  { label: "Payment setup", href: "/admin/settings/payments" },
];

function productLabel(booking: BookingDetail) {
  if (booking.bus) return `${booking.bus.route.from} → ${booking.bus.route.to}`;
  if (booking.hotel) return booking.hotel.hotel.name;
  return booking.productType === "bus" ? "Bus ticket" : "Hotel stay";
}

function statusTone(status: BookingDetail["status"]) {
  if (status === "confirmed") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "pending") return "bg-[#fef3c7] text-[#b45309]";
  return "bg-[#f1f5f9] text-[#64748b]";
}

function StatIcon({
  tone,
  Icon,
}: {
  tone: string;
  Icon: (props: { className?: string }) => ReactElement;
}) {
  const styles: Record<string, string> = {
    pink: "bg-[#fce7f3] text-[#cf2264]",
    amber: "bg-[#fef3c7] text-[#d97706]",
    blue: "bg-[#dbeafe] text-[#2563eb]",
    green: "bg-[#dcfce7] text-[#16a34a]",
  };

  return (
    <span
      className={`grid h-11 w-11 place-items-center rounded-2xl ${styles[tone] ?? styles.pink}`}
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}

export default async function AdminPage() {
  const bookings: BookingDetail[] = await listAllBookings();
  const customers = await listAllUsers();
  const routes = await searchRoutes({ includeInactive: true });
  const hotels = await searchHotels({ rooms: 1, adults: 1, children: 0 });

  const confirmed = bookings.filter((booking) => booking.status === "confirmed");
  const pending = bookings.filter((booking) => booking.status === "pending");
  const busBookings = bookings.filter((booking) => booking.productType === "bus");
  const hotelBookings = bookings.filter((booking) => booking.productType === "hotel");
  const revenueCents = confirmed.reduce((sum, booking) => sum + booking.totalCents, 0);
  const activeCustomers = customers.filter((customer) => customer.booking_count > 0).length;
  const currency = confirmed[0]?.currency ?? "KES";

  const stats = [
    {
      label: "Total bookings",
      value: bookings.length.toLocaleString("en-KE"),
      change: `${pending.length} pending`,
      note: "across buses and hotels",
      Icon: CalendarIcon,
      tone: "pink",
    },
    {
      label: "Gross revenue",
      value: formatMoney(revenueCents, currency),
      change: `${confirmed.length} confirmed`,
      note: "from paid bookings",
      Icon: BoltIcon,
      tone: "amber",
    },
    {
      label: "Customers",
      value: customers.length.toLocaleString("en-KE"),
      change: `${activeCustomers} active`,
      note: "with at least one booking",
      Icon: UserIcon,
      tone: "blue",
    },
    {
      label: "Published inventory",
      value: (routes.length + hotels.length).toLocaleString("en-KE"),
      change: `${routes.length} routes`,
      note: `${hotels.length} hotels live`,
      Icon: BusIcon,
      tone: "green",
    },
  ] as const;

  const routeTotals = new Map<string, { bookings: number; revenueCents: number }>();
  for (const booking of busBookings) {
    if (!booking.bus) continue;
    const label = `${booking.bus.route.from} → ${booking.bus.route.to}`;
    const current = routeTotals.get(label) ?? { bookings: 0, revenueCents: 0 };
    routeTotals.set(label, {
      bookings: current.bookings + 1,
      revenueCents: current.revenueCents + booking.totalCents,
    });
  }
  const topRoutes = [...routeTotals.entries()]
    .map(([name, totals]) => ({ name, ...totals }))
    .sort((a, b) => b.bookings - a.bookings)
    .slice(0, 4);
  const maxRouteBookings = topRoutes[0]?.bookings ?? 1;

  const busShare =
    bookings.length > 0 ? Math.round((busBookings.length / bookings.length) * 100) : 0;
  const hotelShare = bookings.length > 0 ? 100 - busShare : 0;
  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[252px] border-r border-[#e9edf3] bg-white lg:block">
        <div className="flex h-[78px] items-center border-b border-[#f0f2f5] px-7">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/brand/buupass-wordmark.svg"
              alt="BuuPass"
              width={128}
              height={29}
              className="h-7 w-auto"
            />
            <span className="rounded-md bg-[#fff1f6] px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#cf2264]">
              Admin
            </span>
          </Link>
        </div>

        <div className="flex h-[calc(100vh-78px)] flex-col px-4 py-6">
          <p className="px-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#94a3b8]">
            Workspace
          </p>
          <nav className="mt-3 space-y-1">
            {navigation.map(({ label, href, active }) => (
              <Link
                key={label}
                href={href}
                className={`flex items-center justify-between rounded-xl px-3 py-3 text-[13px] font-bold transition ${
                  active
                    ? "bg-[#fff1f6] text-[#cf2264]"
                    : "text-[#64748b] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                }`}
              >
                <span>{label}</span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-[#cf2264]" />}
              </Link>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl bg-[#17172f] p-4 text-white">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#cf2264]">
              <BoltIcon className="h-4 w-4" />
            </span>
            <p className="mt-4 text-[13px] font-extrabold">Need a hand?</p>
            <p className="mt-1 text-[11px] leading-5 text-white/55">
              Get help with your operations workspace.
            </p>
            <button
              type="button"
              className="mt-4 w-full rounded-lg bg-white/10 px-3 py-2 text-[11px] font-bold text-white hover:bg-white/15"
            >
              Contact support
            </button>
          </div>
        </div>
      </aside>

      <main className="lg:pl-[252px]">
        <header className="sticky top-0 z-10 flex h-[78px] items-center justify-between border-b border-[#e9edf3] bg-white/90 px-5 backdrop-blur-md sm:px-8 lg:px-10">
          <div>
            <AdminDateGreeting />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Search"
              className="grid h-10 w-10 place-items-center rounded-xl border border-[#e5e7eb] text-[#64748b] hover:bg-[#f8fafc]"
            >
              <SearchIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="hidden items-center gap-2 rounded-xl border border-[#e5e7eb] px-3 py-2 text-[12px] font-bold text-[#475569] sm:flex"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[#17172f] text-[11px] font-extrabold text-white">
                AD
              </span>
              BuuPass Admin
              <ChevronDownIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 lg:px-10 lg:py-9">
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <p className="text-[13px] font-semibold text-[#64748b]">
              Here&apos;s what&apos;s happening across BuuPass today.
            </p>
            <Link
              href="/admin/bookings"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)] hover:bg-[#b81d58]"
            >
              <CalendarIcon className="h-4 w-4" /> Review bookings{" "}
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>

          <PaymentSetupPrompt />

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(({ label, value, change, note, Icon, tone }) => (
              <article
                key={label}
                className="rounded-2xl border border-[#e9edf3] bg-white p-5 shadow-[0_10px_30px_-24px_rgba(15,23,42,0.3)]"
              >
                <div className="flex items-start justify-between">
                  <StatIcon tone={tone} Icon={Icon} />
                  <span className="rounded-full bg-[#f0fdf4] px-2 py-1 text-[10px] font-extrabold text-[#16a34a]">
                    {change}
                  </span>
                </div>
                <p className="mt-5 text-[12px] font-bold text-[#64748b]">{label}</p>
                <p className="mt-1 text-[26px] font-extrabold tracking-[-0.04em] text-[#111827]">
                  {value}
                </p>
                <p className="mt-1 text-[11px] font-medium text-[#94a3b8]">{note}</p>
              </article>
            ))}
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.65fr)]">
            <AdminBookingActivity bookingCreatedAt={bookings.map((booking) => booking.createdAt)} />

            <article className="rounded-2xl border border-[#e9edf3] bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-[16px] font-extrabold text-[#111827]">Product mix</h2>
                  <p className="mt-1 text-[12px] text-[#94a3b8]">Bookings by service</p>
                </div>
                <Link href="/admin/bookings" className="text-[12px] font-extrabold text-[#cf2264]">
                  Details
                </Link>
              </div>
              <div className="mt-8 flex items-center gap-7">
                <div
                  className="relative grid h-[144px] w-[144px] shrink-0 place-items-center rounded-full"
                  style={{
                    background: `conic-gradient(#cf2264 0 ${busShare}%, #f2a93b ${busShare}% ${busShare + hotelShare}%)`,
                  }}
                >
                  <div className="grid h-[92px] w-[92px] place-items-center rounded-full bg-white">
                    <span className="text-[22px] font-extrabold text-[#111827]">
                      {bookings.length.toLocaleString("en-KE")}
                    </span>
                  </div>
                </div>
                <div className="space-y-4 text-[12px] font-bold text-[#475569]">
                  <p>
                    <i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#cf2264]" />
                    Buses <b className="ml-2 text-[#111827]">{busShare}%</b>
                  </p>
                  <p>
                    <i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#f2a93b]" />
                    Hotels <b className="ml-2 text-[#111827]">{hotelShare}%</b>
                  </p>
                  <p className="text-[11px] font-medium text-[#94a3b8]">
                    {busBookings.length} bus · {hotelBookings.length} hotel
                  </p>
                </div>
              </div>
            </article>
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.65fr)]">
            <article className="overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
              <div className="flex items-center justify-between p-5 sm:p-6">
                <div>
                  <h2 className="text-[16px] font-extrabold text-[#111827]">Recent bookings</h2>
                  <p className="mt-1 text-[12px] text-[#94a3b8]">
                    The latest activity on your platform
                  </p>
                </div>
                <Link href="/admin/bookings" className="text-[12px] font-extrabold text-[#cf2264]">
                  View all <ArrowRightIcon className="ml-1 inline h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left">
                  <thead className="border-y border-[#f0f2f5] bg-[#fafbfc] text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">
                    <tr>
                      <th className="px-5 py-3 font-extrabold">Customer</th>
                      <th className="px-5 py-3 font-extrabold">Reference</th>
                      <th className="px-5 py-3 font-extrabold">Product</th>
                      <th className="px-5 py-3 font-extrabold">Amount</th>
                      <th className="px-5 py-3 font-extrabold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f2f5]">
                    {bookings.slice(0, 5).map((booking) => (
                      <tr key={booking.id} className="text-[12px] font-semibold text-[#475569]">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#fce7f3] text-[10px] font-extrabold text-[#be185d]">
                              {booking.contact.name.slice(0, 2).toUpperCase()}
                            </span>
                            <span className="font-extrabold text-[#111827]">
                              {booking.contact.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4 font-mono text-[11px]">{booking.reference}</td>
                        <td className="px-5 py-4">{productLabel(booking)}</td>
                        <td className="px-5 py-4 font-extrabold text-[#111827]">
                          {formatMoney(booking.totalCents, booking.currency)}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(booking.status)}`}
                          >
                            {booking.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {bookings.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-10 text-center text-[12px] font-semibold text-[#94a3b8]"
                        >
                          No bookings have been made yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="rounded-2xl border border-[#e9edf3] bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-[16px] font-extrabold text-[#111827]">Top routes</h2>
                  <p className="mt-1 text-[12px] text-[#94a3b8]">By booking volume</p>
                </div>
                <BusIcon className="h-5 w-5 text-[#cf2264]" />
              </div>
              <div className="mt-6 space-y-5">
                {topRoutes.map((route) => (
                  <div key={route.name}>
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-extrabold text-[#334155]">{route.name}</span>
                      <span className="font-bold text-[#94a3b8]">{route.bookings} trips</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#f1f5f9]">
                      <span
                        className="block h-full rounded-full bg-[#cf2264]"
                        style={{
                          width: `${Math.max(6, Math.round((route.bookings / maxRouteBookings) * 100))}%`,
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[10px] font-bold text-[#94a3b8]">
                      <span>
                        {Math.round((route.bookings / Math.max(1, busBookings.length)) * 100)}% of
                        bus bookings
                      </span>
                      <span className="text-[#475569]">
                        {formatMoney(route.revenueCents, currency)}
                      </span>
                    </div>
                  </div>
                ))}
                {topRoutes.length === 0 && (
                  <p className="py-6 text-center text-[12px] font-semibold text-[#94a3b8]">
                    Route performance appears once bus bookings start.
                  </p>
                )}
              </div>
            </article>
          </section>
        </div>
      </main>
    </div>
  );
}
