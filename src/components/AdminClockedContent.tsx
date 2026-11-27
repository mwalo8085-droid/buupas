"use client";

import Link from "next/link";
import { startTransition, useEffect, useState } from "react";
import { ArrowRightIcon } from "@/components/icons";

function useCurrentTime() {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const updateNow = () => {
      startTransition(() => {
        setNow(Date.now());
      });
    };

    updateNow();
    const id = setInterval(updateNow, 1000);
    return () => clearInterval(id);
  }, []);

  return now;
}

export function AdminDateGreeting() {
  const now = useCurrentTime();
  const currentDate = now === null ? null : new Date(now);
  const dateLabel = currentDate
    ? currentDate.toLocaleDateString("en-KE", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Today";
  const greeting = currentDate
    ? currentDate.getHours() < 12
      ? "Good morning"
      : currentDate.getHours() < 17
        ? "Good afternoon"
        : "Good evening"
    : "Welcome";

  return (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#94a3b8]">{dateLabel}</p>
      <h1 className="mt-1 text-[23px] font-extrabold tracking-[-0.03em] text-[#111827]">{greeting}, Admin</h1>
    </>
  );
}

function dayKey(value: string | Date) {
  return (typeof value === "string" ? new Date(value) : value).toISOString().slice(0, 10);
}

export function AdminBookingActivity({ bookingCreatedAt }: { bookingCreatedAt: string[] }) {
  const now = useCurrentTime();
  const days = Array.from({ length: 30 }, (_, index) => {
    if (now === null) return null;
    const date = new Date(now);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - (29 - index));
    return date;
  });
  const dailyCounts = days.map((day) =>
    day ? bookingCreatedAt.filter((createdAt) => dayKey(createdAt) === dayKey(day)).length : 0,
  );
  const maxDaily = Math.max(1, ...dailyCounts);

  return (
    <article className="rounded-2xl border border-[#e9edf3] bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-[16px] font-extrabold text-[#111827]">Booking activity</h2>
          <p className="mt-1 text-[12px] text-[#94a3b8]">New bookings over the last 30 days</p>
        </div>
        <Link href="/admin/bookings" className="text-[12px] font-extrabold text-[#cf2264]">
          View all <ArrowRightIcon className="ml-1 inline h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="mt-7 flex h-[210px] items-end gap-1.5 border-b border-[#edf0f4] px-1 pb-0 sm:gap-2.5">
        {dailyCounts.map((count, index) => {
          const height = Math.max(4, Math.round((count / maxDaily) * 170));
          const day = days[index];
          const dayLabel = day?.toLocaleDateString("en-KE", { day: "numeric", month: "short" }) ?? "";
          return (
            <span
              key={day ? dayKey(day) : index}
              className={`group relative flex-1 rounded-t-[5px] ${index >= 23 ? "bg-[#cf2264]" : "bg-[#f7b6cc]"}`}
              style={{ height: `${height}px` }}
              title={day ? `${dayLabel}: ${count} booking${count === 1 ? "" : "s"}` : undefined}
            >
              <span className="absolute -top-6 left-1/2 hidden -translate-x-1/2 rounded bg-[#17172f] px-1.5 py-0.5 text-[9px] font-bold text-white group-hover:block">
                {count}
              </span>
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex justify-between text-[10px] font-bold text-[#94a3b8]">
        <span>{days[0]?.toLocaleDateString("en-KE", { day: "numeric", month: "short" }) ?? "—"}</span>
        <span>{days[14]?.toLocaleDateString("en-KE", { day: "numeric", month: "short" }) ?? "—"}</span>
        <span>{days[29]?.toLocaleDateString("en-KE", { day: "numeric", month: "short" }) ?? "—"}</span>
      </div>
    </article>
  );
}