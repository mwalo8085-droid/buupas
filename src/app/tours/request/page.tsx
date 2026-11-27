"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import "./request.css";

type FormState = {
  interests: string[];
  arrivalDate: string;
  duration: number;
  adults: number;
  children: number;
  travellingAs: string;
  name: string;
  email: string;
  phone: string;
  budget: string;
  accommodation: string;
  notes: string;
};

const initialForm: FormState = {
  interests: ["Safari"],
  arrivalDate: "",
  duration: 5,
  adults: 2,
  children: 0,
  travellingAs: "Couple",
  name: "",
  email: "",
  phone: "",
  budget: "Gold · Premium",
  accommodation: "Comfort",
  notes: "",
};

const interestOptions = ["Safari", "Beach", "Lakes", "City", "Culture", "Hiking"];
const travelTypes = ["Solo", "Couple", "Friends", "Family", "Group"];
const budgets = ["Budget", "Silver · Comfort", "Gold · Premium", "Platinum · Luxury", "Flexible"];
const stays = ["Camping", "Standard", "Comfort", "Luxury", "A mix of styles"];
const steps = ["Your trip", "Travellers", "Contact", "Budget", "Review"];

export default function TourRequestPage() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [step, setStep] = useState(0);
  const [minDate, setMinDate] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    // Read the current date only after hydration to avoid Next.js prerender warnings.
    setMinDate(new Date().toISOString().slice(0, 10));
    const packageSlug = new URLSearchParams(window.location.search).get("package");
    if (packageSlug) {
      const readable = packageSlug.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
      setForm((current) => ({ ...current, interests: current.interests, notes: `Interested in: ${readable}` }));
    }
  }, []);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  function toggleInterest(item: string) {
    setForm((current) => ({
      ...current,
      interests: current.interests.includes(item)
        ? current.interests.filter((interest) => interest !== item)
        : [...current.interests, item],
    }));
  }

  function validateStep() {
    const nextErrors: string[] = [];
    if (step === 0 && form.interests.length === 0) nextErrors.push("Choose at least one trip interest.");
    if (step === 1 && form.adults < 1) nextErrors.push("At least one adult is required.");
    if (step === 2) {
      if (!form.name.trim()) nextErrors.push("Enter your full name.");
      if (!form.email.trim() && !form.phone.trim()) nextErrors.push("Enter an email address or phone number.");
    }
    setErrors(nextErrors);
    return nextErrors.length === 0;
  }

  function nextStep() {
    if (validateStep()) {
      setErrors([]);
      setStep((current) => Math.min(4, current + 1));
    }
  }

  function previousStep() {
    setErrors([]);
    setStep((current) => Math.max(0, current - 1));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateStep()) return;
    const subject = encodeURIComponent("Custom Kenya tour request");
    const body = encodeURIComponent([
      `Arrival: ${form.arrivalDate || "Flexible"}`,
      `Length: ${form.duration} days`,
      `Travellers: ${form.adults} adults, ${form.children} children`,
      `Travelling as: ${form.travellingAs}`,
      `Interests: ${form.interests.join(", ")}`,
      `Name: ${form.name}`,
      `Email: ${form.email}`,
      `Phone: ${form.phone}`,
      `Budget: ${form.budget}`,
      `Accommodation: ${form.accommodation}`,
      `Additional notes: ${form.notes || "None"}`,
    ].join("\n"));
    window.location.href = `mailto:help@buupass.com?subject=${subject}&body=${body}`;
    setSubmitted(true);
  }

  const summaryDate = form.arrivalDate
    ? new Date(`${form.arrivalDate}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
    : "Flexible";

  return (
    <main className="tour-request">
      <section className="tr-hero">
        <div className="tr-hero__inner">
          <div className="tr-breadcrumb"><Link href="/tours">Tours</Link><span>/</span><span>Custom package</span></div>
          <h1>Request a custom package</h1>
        </div>
      </section>

      <div className="tr-wizard-wrap">
        <form className="tr-wizard" onSubmit={handleSubmit} noValidate>
          <div className="tr-wizard-main">
            <div className="tr-progress" aria-label="Booking progress">
              {steps.map((label, index) => (
                <button type="button" key={label} className={`tr-progress-step ${index === step ? "is-active" : ""} ${index < step ? "is-complete" : ""}`} onClick={() => { if (index < step) setStep(index); }}>
                  <span className="tr-progress-line" />
                  <span className="tr-progress-label">{index + 1}. {label}</span>
                </button>
              ))}
            </div>

            {step === 0 && (
              <section className="tr-step-content">
                <h2>What do you want to do in Kenya?</h2>
                <div className="tr-interest-list">
                  {interestOptions.map((item) => (
                    <button type="button" key={item} className={form.interests.includes(item) ? "is-selected" : ""} onClick={() => toggleInterest(item)}>{item}</button>
                  ))}
                </div>
                <h2 className="tr-question">When are you coming?</h2>
                <div className="tr-date-duration">
                  <label className="tr-date-panel"><span>Arrival date in Kenya <b>⌄</b></span><input type="date" min={minDate || undefined} value={form.arrivalDate} onChange={(event) => update("arrivalDate", event.target.value)} /><small>{form.arrivalDate ? new Date(`${form.arrivalDate}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long" }) : "Choose your arrival date"}</small></label>
                  <div className="tr-duration-panel"><span>How many days?</span><div className="tr-duration-control"><strong>{form.duration}<small> days</small></strong><div><button type="button" aria-label="Reduce days" onClick={() => update("duration", Math.max(1, form.duration - 1))}>−</button><button type="button" aria-label="Add days" onClick={() => update("duration", Math.min(60, form.duration + 1))}>+</button></div></div><small>In Kenya, including arrival day</small></div>
                </div>
              </section>
            )}

            {step === 1 && (
              <section className="tr-step-content">
                <h2>Who is travelling?</h2>
                <p className="tr-step-intro">Tell us how many people are joining the trip.</p>
                <div className="tr-count-grid">
                  <label>Adults <div className="tr-number-control"><button type="button" onClick={() => update("adults", Math.max(1, form.adults - 1))}>−</button><strong>{form.adults}</strong><button type="button" onClick={() => update("adults", Math.min(30, form.adults + 1))}>+</button></div></label>
                  <label>Children <div className="tr-number-control"><button type="button" onClick={() => update("children", Math.max(0, form.children - 1))}>−</button><strong>{form.children}</strong><button type="button" onClick={() => update("children", Math.min(30, form.children + 1))}>+</button></div></label>
                </div>
                <h2 className="tr-question">How are you travelling?</h2>
                <div className="tr-interest-list">{travelTypes.map((item) => <button type="button" key={item} className={form.travellingAs === item ? "is-selected" : ""} onClick={() => update("travellingAs", item)}>{item}</button>)}</div>
              </section>
            )}

            {step === 2 && (
              <section className="tr-step-content">
                <h2>How can we reach you?</h2>
                <p className="tr-step-intro">We'll use these details to send your personalised proposal.</p>
                <label className="tr-field"><span>Full name</span><input required autoComplete="name" placeholder="Your full name" value={form.name} onChange={(event) => update("name", event.target.value)} /></label>
                <div className="tr-fields-2">
                  <label className="tr-field"><span>Email address</span><input type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(event) => update("email", event.target.value)} /></label>
                  <label className="tr-field"><span>Phone / WhatsApp</span><input type="tel" autoComplete="tel" placeholder="+254 7XX XXX XXX" value={form.phone} onChange={(event) => update("phone", event.target.value)} /></label>
                </div>
                <p className="tr-privacy">Your details are only used to respond to your tour enquiry.</p>
              </section>
            )}

            {step === 3 && (
              <section className="tr-step-content">
                <h2>What is your budget?</h2>
                <p className="tr-step-intro">Choose a comfortable range. You can still discuss the details with our team.</p>
                <label className="tr-field"><span>Budget per person</span><select value={form.budget} onChange={(event) => update("budget", event.target.value)}>{budgets.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label className="tr-field"><span>Accommodation preference</span><select value={form.accommodation} onChange={(event) => update("accommodation", event.target.value)}>{stays.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label className="tr-field"><span>Anything else we should know?</span><textarea rows={4} placeholder="Special occasions, must-see places, dietary needs, preferred activities..." value={form.notes} onChange={(event) => update("notes", event.target.value)} /></label>
              </section>
            )}

            {step === 4 && (
              <section className="tr-step-content tr-review">
                <h2>Review your request</h2>
                <p className="tr-step-intro">Check your details before sending your custom trip enquiry.</p>
                <dl>
                  <div><dt>Arrival</dt><dd>{summaryDate}</dd></div>
                  <div><dt>Length</dt><dd>{form.duration} days</dd></div>
                  <div><dt>Travellers</dt><dd>{form.adults} adults, {form.children} children</dd></div>
                  <div><dt>Travelling as</dt><dd>{form.travellingAs}</dd></div>
                  <div><dt>Interests</dt><dd>{form.interests.join(", ") || "Not selected"}</dd></div>
                  <div><dt>Contact</dt><dd>{form.name} · {form.email || form.phone}</dd></div>
                  <div><dt>Budget</dt><dd>{form.budget}</dd></div>
                  <div><dt>Accommodation</dt><dd>{form.accommodation}</dd></div>
                </dl>
              </section>
            )}

            {errors.length > 0 && <div className="tr-errors" role="alert">{errors.map((error) => <p key={error}>{error}</p>)}</div>}
            <div className="tr-wizard-actions">
              {step > 0 ? <button type="button" className="tr-back-button" onClick={previousStep}>Back</button> : <span />}
              {step < 4
                ? <button type="button" className="tr-continue" onClick={nextStep}>Continue</button>
                : <button type="submit" className="tr-continue">Send my request</button>}
            </div>
            {submitted && <p className="tr-mail-note" role="status">Your email app should open with your request. If it doesn't, email help@buupass.com directly.</p>}
          </div>

          <aside className="tr-summary">
            <span className="tr-summary-kicker">YOUR REQUEST</span>
            <dl>
              <div><dt>Arrival</dt><dd>{summaryDate}</dd></div>
              <div><dt>Length</dt><dd>{form.duration} days</dd></div>
              <div><dt>Travellers</dt><dd>{form.adults + form.children} people</dd></div>
              <div><dt>Interests</dt><dd>{form.interests.join(", ") || "Not selected"}</dd></div>
              <div><dt>Travelling as</dt><dd>{form.travellingAs}</dd></div>
              <div><dt>Budget</dt><dd>{form.budget}</dd></div>
            </dl>
          </aside>
        </form>
      </div>
    </main>
  );
}
