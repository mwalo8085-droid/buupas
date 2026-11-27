"use client";

import { useState } from "react";
import { ArrowRightIcon, LockIcon } from "@/components/icons";

const providers = [
  { name: "M-Pesa", detail: "STK Push and callbacks", color: "bg-[#dcfce7] text-[#15803d]" },
  { name: "Airtel Money", detail: "Mobile money collections", color: "bg-[#fee2e2] text-[#b91c1c]" },
  { name: "Card payments", detail: "Secure online checkout", color: "bg-[#dbeafe] text-[#1d4ed8]" },
];

export default function PaymentSetupPrompt() {
  const [open, setOpen] = useState(false);

  return (
    <section className="mb-7 overflow-hidden rounded-2xl border border-[#f2c7d8] bg-[linear-gradient(110deg,#fff7fa,#fff)] shadow-[0_12px_30px_-24px_rgba(207,34,100,0.35)]">
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#cf2264] text-white shadow-[0_8px_18px_-10px_rgba(207,34,100,0.8)]"><LockIcon className="h-5 w-5" /></span>
          <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-[15px] font-extrabold text-[#111827]">Complete payment setup</h2><span className="rounded-full bg-[#fff1f6] px-2 py-0.5 text-[10px] font-extrabold text-[#cf2264]">Action needed</span></div><p className="mt-1 max-w-2xl text-[12px] leading-5 text-[#64748b]">Connect your payment providers before accepting live bookings. Sandbox payments are currently available for testing.</p></div>
        </div>
        <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#cf2264] px-4 text-[12px] font-extrabold text-white hover:bg-[#b81d58]">{open ? "Hide setup" : "Set up payments"}<ArrowRightIcon className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : ""}`} /></button>
      </div>
      {open && <div className="border-t border-[#f2dce5] bg-white/70 px-5 py-5 sm:px-6"><div className="grid gap-3 md:grid-cols-3">{providers.map((provider) => <div key={provider.name} className="flex items-center gap-3 rounded-xl border border-[#edf0f4] bg-white p-3"><span className={`grid h-8 w-8 place-items-center rounded-lg text-[14px] font-extrabold ${provider.color}`}>✓</span><div><p className="text-[12px] font-extrabold text-[#111827]">{provider.name}</p><p className="mt-0.5 text-[10px] font-medium text-[#94a3b8]">{provider.detail}</p></div><span className="ml-auto text-[10px] font-extrabold text-[#d97706]">Sandbox</span></div>)}</div><p className="mt-4 text-[11px] font-medium text-[#64748b]">Live credentials and callback verification will be required before production activation.</p></div>}
    </section>
  );
}
