"use client";

import Link from "next/link";
import React from "react";
import ProductNav from "@/components/ProductNav";

const INTERESTS = ["Safari", "Beach", "Lakes", "City", "Culture", "Hiking"];

const STEPS = [
  { id: "trip", label: "Your trip" },
  { id: "travellers", label: "Travellers" },
  { id: "contact", label: "Contact" },
  { id: "budget", label: "Budget" },
  { id: "review", label: "Review" },
];

type FormData = {
  interests: string[];
  arrival: string;
  days: number;
  adults: number;
  children: number;
  name: string;
  email: string;
  phone: string;
  budget: string;
};

const initialForm: FormData = {
  interests: ["Safari"],
  arrival: "2026-12-24",
  days: 5,
  adults: 2,
  children: 0,
  name: "",
  email: "",
  phone: "",
  budget: "",
};

function StepButton({
  index,
  label,
  isDone,
  isCurrent,
}: {
  index: number;
  label: string;
  isDone: boolean;
  isCurrent: boolean;
}) {
  return (
    <button
      type="button"
      disabled
      aria-current={isCurrent ? "step" : undefined}
      className="t-steps__step flex min-w-0 flex-1 flex-col items-start gap-2 border-0 bg-transparent p-0 text-left text-xs font-semibold text-[#687386]"
    >
      <span className={`h-1 w-full rounded-full ${isDone || isCurrent ? "bg-[#cf2264]" : "bg-[#e6e8ee]"}`}>
        <span className="sr-only">{isDone ? "Complete" : isCurrent ? "Current" : "Upcoming"}</span>
      </span>
      <span className={`${isCurrent ? "block" : "hidden"} t-steps__label truncate sm:block ${isCurrent ? "text-[#172033]" : ""}`}>
        {index}. {label}
      </span>
    </button>
  );
}

export default function ToursRequest() {
  const [step, setStep] = React.useState(1);
  const [form, setForm] = React.useState<FormData>(initialForm);
  const [submitted, setSubmitted] = React.useState(false);
  const [minDate, setMinDate] = React.useState("");

  const arrivalDate = form.arrival || "2026-12-24";
  const arrivalLabel = arrivalDate
    ? `${new Date(arrivalDate).getDate()} ${new Date(arrivalDate).toLocaleString("en-US", {
        month: "short",
      })}'${new Date(arrivalDate).getFullYear().toString().slice(-2)}`
    : "24 Dec'26";
  const arrivalDay = arrivalDate
    ? new Date(arrivalDate).toLocaleDateString("en-US", { weekday: "long" })
    : "Thursday";

  const canAdvance =
    step === 1
      ? form.interests.length > 0 && !!form.arrival
      : step === 2
      ? form.adults >= 1
      : step === 3
      ? form.name.trim() && (form.email.trim() || form.phone.trim())
      : step === 4
      ? form.budget.length > 0
      : true;

  const next = () => {
    if (canAdvance && step < STEPS.length) setStep((s) => s + 1);
  };

  const prev = () => {
    if (step > 1) setStep((s) => s - 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="tours-request">
      <header className="relative z-20 h-16 border-b border-[#e6e8ee] bg-white">
        <div className="mx-auto flex h-full max-w-[1200px] items-center gap-3 px-4">
          <Link href="/" aria-label="BuuPass home" className="hidden shrink-0 sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/brand/buupass-wordmark.svg"
              alt="BuuPass"
              width={118}
              height={27}
              className="h-auto w-[104px] sm:w-[118px]"
            />
          </Link>
          <div className="min-w-0 flex-1">
            <ProductNav variant="scroll" activeProduct="Tours" />
          </div>
          <nav aria-label="More BuuPass links" className="hidden shrink-0 items-center gap-5 xl:flex">
            <Link href="/referrals" className="text-[12px] font-bold text-[#172033] hover:text-[#cf2264]">
              Refer &amp; Earn
            </Link>
            <a href="https://blog.buupass.com/" className="text-[12px] font-bold text-[#172033] hover:text-[#cf2264]">
              Blog
            </a>
          </nav>
        </div>
      </header>
      <section className="relative isolate overflow-hidden bg-[linear-gradient(112deg,#161a40_0%,#20264f_62%,#48223d_100%)] text-white">
        <div
          className="pointer-events-none absolute -right-[100px] -top-[300px] -z-10 h-[600px] w-[600px] rounded-full"
          aria-hidden="true"
          style={{ background: "radial-gradient(circle, rgba(236, 36, 113, 0.32), transparent 68%)" }}
        />
        <div className="mx-auto min-h-[263px] max-w-[1200px] px-4 pb-[68px] pt-[78px]">
          <nav aria-label="Breadcrumb" className="flex items-center gap-3 text-[13px] text-[#c9ccda]">
            <Link href="/tours" className="font-semibold text-white">Tours</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="font-semibold text-white">Custom package</span>
          </nav>
          <h1 className="mt-5 max-w-[320px] text-[clamp(38px,5vw,52px)] font-extrabold leading-[1.08] text-white sm:max-w-none">
            Request a custom package
          </h1>
        </div>
      </section>
      {submitted ? (
        <section className="t-page max-w-[1200px] mx-auto px-4 pt-56 pb-72 text-center">
          <div className="w-[80px] h-[80px] rounded-full bg-[#dcfce7] flex items-center justify-center mx-auto mb-10">
            <span className="text-[40px]">✓</span>
          </div>
          <h2 className="text-3xl font-bold tracking-tight">Request received</h2>
          <p className="mt-6 text-[#64748b] text-lg">
            Thanks! Our team will send your custom proposal within 24 hours.
          </p>
          <Link
            href="/tours"
            className="mt-10 inline-flex items-center gap-6 border-0 bg-[#cf2264] text-white px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors hover:bg-[#a81950]"
          >
            Browse packages
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        </section>
      ) : (
        <main className="t-page t-page--over relative mx-auto -mt-20 max-w-[1280px] px-4 pb-20 lg:-mt-1">
          <div className="t-panel relative overflow-hidden rounded-[18px] border border-[#e6e8ee] bg-white shadow-[0_24px_50px_-20px_rgba(15,23,42,0.25)]">
            <div className="t-form grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="t-form__main min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
                {/* Progress steps */}
                <div className="t-steps mb-10 flex gap-3 sm:gap-5">
                  {STEPS.map((s, i) => (
                    <StepButton
                      key={s.id}
                      index={i + 1}
                      label={s.label}
                      isDone={i + 1 < step}
                      isCurrent={i + 1 === step}
                    />
                  ))}
                </div>

                {/* Step 1: Your trip */}
                {step === 1 && (
                  <div className="t-form__stack space-y-10">
                    <div className="t-form__group">
                      <div className="t-form__q text-[#172033] text-lg font-semibold mb-6">
                        What do you want to do in Kenya?
                      </div>
                      <div className="t-options flex flex-wrap gap-4">
                        {INTERESTS.map((interest) => {
                          const isOn = form.interests.includes(interest);
                          return (
                            <button
                              key={interest}
                              type="button"
                              role="button"
                              aria-pressed={isOn}
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  interests: f.interests.includes(interest)
                                    ? f.interests.filter((i) => i !== interest)
                                    : [...f.interests, interest],
                                }))
                              }
                              className={`t-opt inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors border ${
                                isOn
                                  ? "is-on bg-[#cf2264] text-white border-transparent"
                                  : "border-[#e6e8ee] text-[#687386] hover:bg-[#f7f7f9]"
                              }`}
                            >
                              {interest}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="t-form__group">
                      <div className="t-form__q text-[#172033] text-lg font-semibold mb-6">
                        When are you coming?
                      </div>
                      <div className="t-cells t-cells--stack grid gap-1">
                        <label className="t-cell t-cell--date relative bg-white p-6 rounded-18 border border-[#e6e8ee] cursor-pointer">
                          <span className="t-cell__label text-[#687386] text-sm font-medium block">
                            Arrival date in Kenya{" "}
                            <span className="ml-[4px] text-brand text-[11px]">▾</span>
                          </span>
                          <span className="t-cell__date block overflow-hidden text-[#172033] text-[18px] font-semibold leading-[38px] whitespace-nowrap truncate mt-1">
                            <b className="mr-[4px] text-[28px] font-[850] tracking-tight">
                              {new Date(arrivalDate).getDate()}
                            </b>
                            {arrivalLabel.split(" ").slice(1).join(" ")}
                          </span>
                          <span className="t-cell__sub mt-[2px] block text-xs font-medium text-[#687386] whitespace-nowrap truncate">
                            {arrivalDay}
                          </span>
                          <input
                            type="date"
                            aria-label="Arrival date in Kenya"
                            min={minDate}
                            value={arrivalDate}
                            onFocus={() => setMinDate(new Date().toISOString().split("T")[0])}
                            onChange={(e) => setForm((f) => ({ ...f, arrival: e.target.value }))}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer border-0 p-0"
                            autoComplete="off"
                          />
                        </label>
                        <div className="t-cell bg-white p-6 rounded-18 border border-[#e6e8ee]">
                          <span
                            id="t-req-days"
                            className="t-cell__label text-[#687386] text-sm font-medium block"
                          >
                            How many days?
                          </span>
                          <div className="t-cell__count flex items-center justify-between gap-8 h-[38px] mt-2">
                            <b
                              aria-labelledby="t-req-days"
                              className="text-[28px] font-[850] tracking-tight leading-[38px] text-[#172033] whitespace-nowrap"
                            >
                              {form.days}<small className="text-[18px] font-medium"> days</small>
                            </b>
                            <span className="t-cell__steps flex gap-6">
                              <button
                                type="button"
                                aria-label="Fewer days"
                                onClick={() =>
                                  setForm((f) => ({ ...f, days: Math.max(1, f.days - 1) }))
                                }
                                className="w-[30px] h-[30px] rounded-full border border-[#e6e8ee] bg-white text-[#cf2264] text-sm font-medium flex items-center justify-center cursor-pointer"
                              >
                                −
                              </button>
                              <button
                                type="button"
                                aria-label="More days"
                                onClick={() =>
                                  setForm((f) => ({ ...f, days: f.days + 1 }))
                                }
                                className="w-[30px] h-[30px] rounded-full border border-[#e6e8ee] bg-white text-[#cf2264] text-sm font-medium flex items-center justify-center cursor-pointer"
                              >
                                +
                              </button>
                            </span>
                          </div>
                          <span className="t-cell__sub mt-[2px] block text-xs font-medium text-[#687386] whitespace-nowrap truncate">
                            In Kenya, including arrival day
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="t-form__nav mt-16 flex items-center justify-between">
                      <span className="t-spacer" />
                      <button
                        type="button"
                        className={`t-btn t-btn--cta inline-flex items-center gap-6 border-0 px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                          canAdvance ? "bg-[#cf2264] text-white hover:bg-[#a81950]" : "bg-[#e6e8ee] text-[#687386]"
                        }`}
                        disabled={!canAdvance}
                        onClick={next}
                      >
                        Continue
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 2: Travellers */}
                {step === 2 && (
                  <div className="t-form__stack space-y-10">
                    <div className="t-form__group">
                      <div className="t-form__q text-[#172033] text-lg font-semibold mb-6">
                        Who&rsquo;s coming?
                      </div>
                      <div className="grid grid-cols-2 gap-6">
                        {[
                          { label: "Adults (12+)", key: "adults" },
                          { label: "Children (under 12)", key: "children" },
                        ].map(({ label, key }) => (
                          <div key={key} className="bg-white p-6 rounded-18 border border-[#e6e8ee] flex flex-col gap-4">
                            <span className="text-[#687386] text-sm font-medium">{label}</span>
                            <div className="flex items-center justify-between gap-8 h-[38px]">
                              <b
                                className="text-[28px] font-[850] tracking-tight leading-[38px] text-[#172033] whitespace-nowrap"
                              >
                                {form[key as keyof FormData]}
                              </b>
                              <div className="flex gap-6">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setForm((f) => {
                                      const v = f[key as keyof FormData] as number;
                                      return { ...f, [key]: Math.max(key === "adults" ? 1 : 0, v - 1) };
                                    })
                                  }
                                  className="w-[30px] h-[30px] rounded-full border border-[#e6e8ee] bg-white text-[#cf2264] text-sm font-medium flex items-center justify-center cursor-pointer"
                                >
                                  −
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setForm((f) => {
                                      const v = f[key as keyof FormData] as number;
                                      return { ...f, [key]: v + 1 };
                                    })
                                  }
                                  className="w-[30px] h-[30px] rounded-full border border-[#e6e8ee] bg-white text-[#cf2264] text-sm font-medium flex items-center justify-center cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="t-form__nav mt-16 flex items-center justify-between">
                      <button
                        type="button"
                        className="t-btn inline-flex items-center gap-6 border-0 bg-[#f7f7f9] text-[#172033] px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors hover:bg-[#e6e8ee]"
                        onClick={prev}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                        Back
                      </button>
                      <button
                        type="button"
                        className="t-btn t-btn--cta inline-flex items-center gap-6 border-0 bg-[#cf2264] text-white px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors hover:bg-[#a81950]"
                        onClick={next}
                      >
                        Continue
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 3: Contact */}
                {step === 3 && (
                  <div className="t-form__stack space-y-10">
                    <div className="t-form__group">
                      <div className="t-form__q text-[#172033] text-lg font-semibold mb-6">
                        How can we reach you?
                      </div>
                      <div className="grid gap-6 md:grid-cols-2">
                        {[
                          { label: "Full name", type: "text", key: "name", placeholder: "Your full name" },
                          { label: "Email", type: "email", key: "email", placeholder: "you@example.com" },
                          { label: "Phone / WhatsApp", type: "tel", key: "phone", placeholder: "+254 7XX XXX XXX" },
                        ].map((field) => (
                          <div key={field.key} className="flex flex-col gap-3 md:col-span-1">
                            <label className="text-[#687386] text-sm font-medium block">{field.label}</label>
                            <input
                              type={field.type}
                              value={form[field.key as keyof FormData] as string}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, [field.key]: e.target.value }))
                              }
                              placeholder={field.placeholder}
                              className="h-[50px] rounded-12 border border-[#e6e8ee] bg-white px-6 text-[#172033] outline-none focus:border-[#cf2264]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="t-form__nav mt-16 flex items-center justify-between">
                      <button
                        type="button"
                        className="t-btn inline-flex items-center gap-6 border-0 bg-[#f7f7f9] text-[#172033] px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors hover:bg-[#e6e8ee]"
                        onClick={prev}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                        Back
                      </button>
                      <button
                        type="button"
                        className={`t-btn t-btn--cta inline-flex items-center gap-6 border-0 px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                          canAdvance ? "bg-[#cf2264] text-white hover:bg-[#a81950]" : "bg-[#e6e8ee] text-[#687386]"
                        }`}
                        disabled={!canAdvance}
                        onClick={next}
                      >
                        Continue
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 4: Budget */}
                {step === 4 && (
                  <div className="t-form__stack space-y-10">
                    <div className="t-form__group">
                      <div className="t-form__q text-[#172033] text-lg font-semibold mb-6">
                        What&rsquo;s your budget?
                      </div>
                      <div className="grid gap-6 md:grid-cols-2">
                        {[
                          "Under $300",
                          "$300 – $600",
                          "$600 – $1,000",
                          "$1,000 – $2,000",
                          "$2,000+",
                          "Flexible",
                        ].map((b) => (
                          <button
                            key={b}
                            type="button"
                            role="button"
                            aria-pressed={form.budget === b}
                            onClick={() => setForm((f) => ({ ...f, budget: b }))}
                            className={`t-opt h-[56px] rounded-12 border px-6 py-4 text-left text-[#172033] font-medium transition-colors ${
                              form.budget === b
                                ? "is-on bg-[#cf2264]/10 text-[#cf2264] border-[#cf2264]/50"
                                : "border-[#e6e8ee] text-[#687386] hover:bg-[#f7f7f9]"
                            }`}
                          >
                            {b}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="t-form__nav mt-16 flex items-center justify-between">
                      <button
                        type="button"
                        className="t-btn inline-flex items-center gap-6 border-0 bg-[#f7f7f9] text-[#172033] px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors hover:bg-[#e6e8ee]"
                        onClick={prev}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                        Back
                      </button>
                      <button
                        type="button"
                        className={`t-btn t-btn--cta inline-flex items-center gap-6 border-0 px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                          canAdvance ? "bg-[#cf2264] text-white hover:bg-[#a81950]" : "bg-[#e6e8ee] text-[#687386]"
                        }`}
                        disabled={!canAdvance}
                        onClick={next}
                      >
                        Continue
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 5: Review */}
                {step === 5 && (
                  <div className="t-form__stack space-y-10">
                    <div className="t-form__group">
                      <div className="t-form__q text-[#172033] text-lg font-semibold mb-6">
                        Review your request
                      </div>
                      <div className="bg-[#f7f7f9] rounded-18 p-8 border border-[#e6e8ee]">
                        <div className="grid gap-4">
                          <div className="flex justify-between text-sm">
                            <span className="text-[#687386]">Interests</span>
                            <span className="text-[#172033] font-medium">{form.interests.join(", ")}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-[#687386]">Arrival</span>
                            <span className="text-[#172033] font-medium">{arrivalLabel}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-[#687386]">Length</span>
                            <span className="text-[#172033] font-medium">{form.days} days</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-[#687386]">Travellers</span>
                            <span className="text-[#172033] font-medium">
                              {form.adults} adult{form.adults !== 1 ? "s" : ""}{form.children > 0 ? `, ${form.children} child${form.children !== 1 ? "ren" : ""}` : ""}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-[#687386]">Contact</span>
                            <span className="text-[#172033] font-medium">{form.name}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-[#687386]">Budget</span>
                            <span className="text-[#172033] font-medium">{form.budget || "Flexible"}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="t-form__nav mt-16 flex items-center justify-between">
                      <button
                        type="button"
                        className="t-btn inline-flex items-center gap-6 border-0 bg-[#f7f7f9] text-[#172033] px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors hover:bg-[#e6e8ee]"
                        onClick={prev}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                        Back
                      </button>
                      <button
                        type="submit"
                        className="t-btn t-btn--cta inline-flex items-center gap-6 border-0 bg-[#cf2264] text-white px-24 py-12 rounded-10 text-[14.5px] font-semibold transition-colors hover:bg-[#a81950]"
                        onClick={handleSubmit}
                      >
                        Send request
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Summary sidebar */}
              <aside className="t-summary hidden border-l border-[#e6e8ee] bg-[#fafafb] px-7 py-10 lg:block">
                <div className="t-eyebrow text-[#687386] text-xs font-[850] tracking-[0.18em] uppercase mb-6">
                  YOUR REQUEST
                </div>
                {[
                  { label: "Arrival", value: arrivalLabel },
                  { label: "Length", value: `${form.days} days` },
                  {
                    label: "Travellers",
                    value: `${form.adults} adult${form.adults !== 1 ? "s" : ""}${form.children > 0 ? `, ${form.children} child${form.children !== 1 ? "ren" : ""}` : ""}`,
                  },
                  { label: "Interests", value: form.interests.join(", ") },
                  { label: "Travelling as", value: "Couple" },
                  { label: "Budget", value: form.budget || "Gold · Premium" },
                ].map((row) => (
                  <div key={row.label} className="t-summary__row flex justify-between text-sm border-b border-[#e6e8ee] py-4 last:border-0">
                    <span className="text-[#687386]">{row.label}</span>
                    <b className="text-[#172033] font-medium">{row.value}</b>
                  </div>
                ))}
              </aside>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
