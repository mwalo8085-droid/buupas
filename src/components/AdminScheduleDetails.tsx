"use client";

import Link from "next/link";
import { BusIcon, ArrowRightIcon, XIcon } from "@/components/icons";
import AdminSeatManager from "@/components/AdminSeatManager";
import { formatDuration, formatMoney, formatTime } from "@/lib/format";
import type { Schedule } from "@/types/api";

function statusTone(status: string) {
  if (status === "active") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "cancelled") return "bg-[#f1f5f9] text-[#64748b]";
  return "bg-[#fef3c7] text-[#b45309]";
}

function dateValue(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

type AdminScheduleDetailsProps = {
  initialSchedule: Schedule;
};

export default function AdminScheduleDetails({ initialSchedule }: AdminScheduleDetailsProps) {
  const schedule = initialSchedule;

  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]">
      <header className="border-b border-[#e9edf3] bg-white px-5 py-5 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Link href="/admin/schedules" className="text-[12px] font-extrabold text-[#64748b] hover:text-[#cf2264]">
              Schedules
            </Link>
            <span className="text-[#cbd5e1]">/</span>
            <span className="text-[12px] font-extrabold text-[#111827]">{schedule.routeName}</span>
          </div>
          <Link href="/" className="hidden text-[12px] font-bold text-[#cf2264] sm:block">
            Open customer site <ArrowRightIcon className="ml-1 inline h-3 w-3" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">
              Trip details
            </p>
            <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">
              {schedule.routeName}
            </h1>
            <p className="mt-2 max-w-xl text-[13px] font-medium text-[#64748b]">
              View complete trip information including bus, operator, timing, and fare.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/schedules"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#e2e8f0] px-4 text-[12px] font-extrabold text-[#64748b] hover:bg-[#f8fafc]"
            >
              <BusIcon className="h-4 w-4 mr-2" /> Back to schedules
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Departure</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">
              {formatTime(`2000-01-01T${schedule.departTime}:00+03:00`)}
            </p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Duration</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{formatDuration(schedule.durationMin)}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Fare</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{formatMoney(schedule.priceCents, schedule.currency)}</p>
          </article>
          <article className="rounded-2xl border border-[#e9edf3] bg-white p-5">
            <p className="text-[11px] font-bold text-[#94a3b8]">Capacity</p>
            <p className="mt-2 text-[26px] font-extrabold text-[#111827]">{schedule.totalSeats} seats</p>
          </article>
        </div>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="border-b border-[#f0f2f5] p-5 sm:p-6">
            <h2 className="text-[16px] font-extrabold text-[#111827]">Seat availability</h2>
            <p className="mt-1 text-[12px] text-[#94a3b8]">Blocked seats are taken on every day this trip runs.</p>
          </div>
          <div className="p-5 sm:p-6">
            <AdminSeatManager scheduleId={schedule.id} />
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex items-start justify-between border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Trip information</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">Route, operator, and timing details.</p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:p-6 sm:grid-cols-2 xl:grid-cols-3">
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Route</p>
              <p className="mt-1 font-bold text-[#334155]">{schedule.originName} → {schedule.destinationName}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Operator</p>
              <p className="mt-1 font-bold text-[#334155]">{schedule.operatorName}</p>
              <p className="mt-1 text-[10px] text-[#94a3b8]">{schedule.operatorSlug}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus</p>
              <p className="mt-1 font-bold text-[#334155]">{schedule.busName ?? "Not assigned"}</p>
              <p className="mt-1 text-[10px] text-[#94a3b8]">{schedule.busRegistrationNumber ?? "—"}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Bus class</p>
              <p className="mt-1 font-bold text-[#334155]">{schedule.busClass}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Status</p>
              <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${statusTone(schedule.status)}`}>
                {schedule.status}
              </span>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Created</p>
              <p className="mt-1 font-bold text-[#334155]">{dateValue(schedule.createdAt)}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Last updated</p>
              <p className="mt-1 font-bold text-[#334155]">{dateValue(schedule.updatedAt)}</p>
            </article>
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
          <div className="flex items-start justify-between border-b border-[#f0f2f5] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">Route details</h2>
              <p className="mt-1 text-[12px] text-[#94a3b8]">Origin and destination cities.</p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:p-6 sm:grid-cols-2">
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Origin</p>
              <p className="mt-1 font-bold text-[#334155]">{schedule.originName}</p>
              <p className="mt-1 text-[10px] text-[#94a3b8]">{schedule.originCounty ?? ""}, {schedule.originCountry}</p>
            </article>
            <article className="rounded-xl border border-[#e2e8f0] bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#94a3b8]">Destination</p>
              <p className="mt-1 font-bold text-[#334155]">{schedule.destinationName}</p>
              <p className="mt-1 text-[10px] text-[#94a3b8]">{schedule.destinationCounty ?? ""}, {schedule.destinationCountry}</p>
            </article>
          </div>
        </section>

        {schedule.amenities.length > 0 && (
          <section className="mt-8 overflow-hidden rounded-2xl border border-[#e9edf3] bg-white">
            <div className="border-b border-[#f0f2f5] p-5 sm:p-6">
              <h2 className="text-[16px] font-extrabold text-[#111827]">Amenities</h2>
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap gap-2">
                {schedule.amenities.map((amenity) => (
                  <span key={amenity} className="rounded-md bg-[#f0fdf4] px-2.5 py-0.5 text-[10px] font-semibold text-[#16a34a] capitalize">
                    {amenity.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
