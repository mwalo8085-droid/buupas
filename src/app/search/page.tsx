import Link from "next/link";

export const metadata = {
  title: "Flight Search | BuuPass",
  description: "Book cheap flights in Kenya and across Africa with BuuPass.",
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <div className="min-h-screen bg-[#f7f7f7] text-[#252a31] font-sans antialiased">
      {/* Navigation header */}
      <header
        className="fixed top-0 left-0 right-0 z-[999] bg-white border-b border-[#00000014]"
      >
        <div className="mx-auto max-w-[1476px] px-10 h-[64px] flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img
              src="https://buupass.com/flights/assets/img/company1/buupass-lg.webp"
              alt="BuuPass"
              width={130}
              className="h-auto block"
            />
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            <Link
              href="/"
              className="text-[15px] font-[520] text-[#252a31] hover:text-[#cf2264] transition-colors duration-150"
            >
              Buses
            </Link>
            <Link
              href="/hotels"
              className="text-[15px] font-[520] text-[#252a31] hover:text-[#cf2264] transition-colors duration-150"
            >
              Hotels
            </Link>
            <Link
              href="/flights"
              className="text-[15px] font-[520] text-[#cf2264] border-b-2 border-[#cf2264]"
            >
              Flights
            </Link>
            <Link
              href="/trains"
              className="text-[15px] font-[520] text-[#252a31] hover:text-[#cf2264] transition-colors duration-150"
            >
              Trains
            </Link>
            <Link
              href="/tours"
              className="text-[15px] font-[520] text-[#252a31] hover:text-[#cf2264] transition-colors duration-150"
            >
              Tours
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="https://blog.buupass.com/"
              className="text-[12px] font-[500] text-[#334155] hover:text-[#cf2264] transition-colors duration-150"
            >
              Blog
            </Link>
            <Link
              href="#"
              className="px-6 py-2 rounded-full border border-[#00000014] text-[12px] font-[700] text-[#252a31] hover:bg-[#f5f7f9] transition-colors duration-150"
            >
              Manage my account
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative pt-[112px] pb-24 px-10">
        <div className="mx-auto max-w-[1476px]">
          <p className="text-[12px] font-bold uppercase tracking-[0.24em] text-[#ea0c6a]/90">
            Why pay more to fly?
          </p>
          <h1 className="mt-4 max-w-[660px] text-[34px] font-black leading-[1.08] tracking-[-0.045em] text-[#0f172a] sm:text-[42px] lg:text-[44px]">
            Book flights across Kenya and beyond at the best fares
          </h1>
        </div>
      </section>

      {/* Search shell */}
      <section
        className="relative z-20 mx-auto -mt-10 max-w-[1180px] px-4 pb-10 sm:-mt-20 sm:pb-12 lg:px-8"
        aria-label="Search flights"
      >
        <div className="relative rounded-[22px] border-0 bg-white shadow-[#0F172A40]_0px_1px_2px_0px_,#0F172A18_0px_24px_48px_-24px_ px-4 pb-8 pt-[78px] sm:rounded-[16px] sm:px-6 sm:pb-12 sm:pt-16">
          <form className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1.3fr)_auto_minmax(0,1.3fr)_minmax(0,0.92fr)_minmax(0,0.92fr)_minmax(0,1.1fr)] lg:items-stretch lg:gap-0">
              {/* From */}
              <div className="col-span-2 flex min-w-0 flex-col px-4 py-3 rounded-l-[11px] lg:col-span-1">
                <span className="flex items-center gap-2 text-[14px] font-medium leading-5 text-[#475569] uppercase tracking-[0.08em]">
                  From
                </span>
                <input
                  type="text"
                  list="flight-airports"
                  placeholder="City or airport"
                  defaultValue="Nairobi (NBO)"
                  className="h-[34px] w-full min-w-0 bg-transparent text-[18px] font-extrabold leading-[28px] tracking-[-0.01em] text-[#0f172a] outline-none placeholder:text-[#b7c3d3] sm:h-[38px] sm:text-[28px]"
                />
              </div>
              {/* To */}
              <div className="col-span-2 flex min-w-0 flex-col border-t border-[#e2e8f0] px-4 py-3 lg:col-span-1 lg:border-l lg:border-t-0">
                <span className="flex items-center gap-2 text-[14px] font-medium leading-5 text-[#475569] uppercase tracking-[0.08em]">
                  To
                </span>
                <input
                  type="text"
                  list="flight-airports"
                  placeholder="City or airport"
                  defaultValue="Mombasa (MBA)"
                  className="h-[34px] w-full min-w-0 bg-transparent text-[18px] font-extrabold leading-[28px] tracking-[-0.01em] text-[#0f172a] outline-none placeholder:text-[#b7c3d3] sm:h-[38px] sm:text-[28px]"
                />
              </div>
              {/* Departure */}
              <div className="flex min-w-0 flex-col border-t border-[#e2e8f0] px-4 py-3 lg:border-l lg:border-t-0">
                <span className="flex items-center gap-2 text-[14px] font-medium leading-5 text-[#475569] uppercase tracking-[0.08em]">
                  Departure
                </span>
                <input
                  type="date"
                  defaultValue="2026-12-08"
                  min="2026-12-06"
                  className="h-[38px] w-full min-w-0 bg-transparent text-[16px] font-bold leading-6 text-[#0f172a] outline-none"
                />
              </div>
              {/* Return */}
              <div className="flex min-w-0 flex-col border-t border-[#e2e8f0] px-4 py-3 lg:border-l lg:border-t-0">
                <span className="flex items-center gap-2 text-[14px] font-medium leading-5 text-[#475569] uppercase tracking-[0.08em]">
                  Return
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="h-[38px] text-left text-[16px] font-extrabold text-[#ea0c6a] hover:underline"
                  >
                    + Add return
                  </button>
                </div>
              </div>
              {/* Travellers & class */}
              <div className="relative col-span-2 min-w-0 border-t border-[#e2e8f0] px-4 py-3 lg:col-span-1 lg:border-l lg:border-t-0">
                <button
                  type="button"
                  className="flex min-h-full w-full items-center justify-between gap-2 px-[22px] py-[14px] text-left outline-none"
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[#64748b]">
                      Travellers &amp; class
                    </span>
                    <span className="mt-1 block truncate text-sm font-extrabold text-[#0f172a]">
                      1 Traveller · Economy
                    </span>
                  </span>
                  <svg
                    className="h-4 w-4 shrink-0 text-[#64748b]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              </div>
            </div>
            <datalist id="flight-airports">
              <option value="Nairobi (NBO)" />
              <option value="Mombasa (MBA)" />
              <option value="Kisumu (KIS)" />
              <option value="Eldoret (EDL)" />
              <option value="Malindi (MYD)" />
              <option value="Zanzibar (ZNZ)" />
              <option value="Kampala (EBB)" />
              <option value="Dubai (DXB)" />
              <option value="London (LHR)" />
              <option value="Amsterdam (AMS)" />
              <option value="New York (JFK)" />
              <option value="Rome (FCO)" />
            </datalist>
            <div className="mt-5 flex flex-col gap-4 border-t border-[#edf0f4] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#64748b]">Popular:</span>
                {["Mombasa (MBA)", "Kisumu (KIS)", "Diani (UKA)", "Eldoret (EDL)", "London (LHR)"].map(
                  (city) => (
                    <button
                      key={city}
                      type="button"
                      className="rounded-full border border-[#e2e8f0] px-3 py-1.5 text-[11px] font-semibold text-[#475569] hover:border-[#ea0c6a] hover:bg-[#fff5f8] hover:text-[#ea0c6a] transition-colors duration-150"
                    >
                      {city}
                    </button>
                  )
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold text-[#64748b] sm:ml-auto">
                <span className="text-emerald-600">▣</span> Pay securely with{" "}
                <span className="text-base font-black text-[#25a65a]">M-PESA</span>{" "}
                <span className="text-sm font-black text-[#e11d48]">airtel</span>{" "}
                <span className="text-base font-black italic text-[#0756a5]">VISA</span>
              </div>
            </div>
            <div className="relative -mb-12 mt-5 flex justify-center">
              <button
                type="submit"
                className="inline-flex h-14 min-w-[240px] items-center justify-center gap-2 rounded-full bg-[linear-gradient(93deg,#ec2471,#b7195b)] px-10 text-xl font-black uppercase tracking-[0.08em] text-white shadow-[#EA0C6A8C]_0px_8px_20px_-10px transition-all duration-150 hover:-translate-y-0.5"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                Search flights
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Featured cards grid */}
      <section className="mx-auto max-w-[1180px] px-10 py-16 lg:px-8">
        <h2 className="text-[26px] font-[400] text-[#ffffff] mb-8">
          Featured flights
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card flex flex-col h-[300px]">
              <div className="h-[160px] rounded-t-[14px] bg-[#f5f7f9] overflow-hidden">
                <img
                  src="https://buupass.com/flights/assets/img/company1/buupass-lg.webp"
                  alt="Flight"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[13px] font-[500] text-[#ea0c6a] uppercase tracking-[0.08em] mb-1">
                    Jambojet JM 8610
                  </p>
                  <h3 className="text-[16px] font-[700] text-[#0f172a] leading-[1.1] mb-2">
                    Nairobi → Mombasa
                  </h3>
                  <p className="text-[13px] text-[#64748b] mb-3">
                    Tue, 8 Dec · 18:15 → 19:30 · 1h 15m
                  </p>
                </div>
                <button className="button-primary w-fit self-start mt-auto">
                  Book now
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-[#16a34a1a] border-t border-[#00000014] pt-16 pb-10 text-white px-10">
        <div className="mx-auto max-w-[1476px] grid grid-cols-2 md:grid-cols-4 gap-9">
          <div>
            <img
              src="https://buupass.com/flights/assets/img/company1/logo-name.png"
              alt="BuuPass"
              width={120}
              className="mb-3 block"
            />
            <p className="text-[11px] leading-5 text-[#FFFFFF8A]">
              Book buses, flights, hotels and tours in Kenya.
            </p>
          </div>
          <div>
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#FFFFFF61] mb-3">
              The company
            </h3>
            <div className="space-y-2 text-[11px] font-semibold text-[#FFFFFF8A]">
              <a className="block hover:text-white">About the Company</a>
              <a className="block hover:text-white">Contact us</a>
              <a className="block hover:text-white">Terms &amp; Conditions</a>
              <a className="block hover:text-white" href="https://blog.buupass.com/">
                Blog
              </a>
            </div>
          </div>
          <div>
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#FFFFFF61] mb-3">
              Popular flights
            </h3>
            <div className="space-y-2 text-[11px] font-semibold text-[#FFFFFF8A]">
              <Link
                className="block hover:text-white"
                href="/flights/nairobi-to-mombasa"
              >
                Nairobi - Mombasa
              </Link>
              <Link
                className="block hover:text-white"
                href="/flights/nairobi-to-kisumu"
              >
                Nairobi - Kisumu
              </Link>
              <Link
                className="block hover:text-white"
                href="/flights/nairobi-to-dubai"
              >
                Nairobi - Dubai
              </Link>
              <Link
                className="block hover:text-white"
                href="/flights/nairobi-to-london"
              >
                Nairobi - London
              </Link>
            </div>
          </div>
          <div>
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#FFFFFF61] mb-3">
              Our products
            </h3>
            <div className="space-y-2 text-[11px] font-semibold text-[#FFFFFF8A]">
              <a className="block hover:text-white">BMS</a>
              <a className="block hover:text-white">Car hire</a>
              <a className="block hover:text-white">Parcel</a>
              <a className="block hover:text-white">Booking APIs</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
