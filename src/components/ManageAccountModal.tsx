"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth-context";
import { bookingApi, errorMessage } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type { BookingDetail, OtpChallenge } from "@/types/api";

interface ManageAccountModalProps {
  open: boolean;
  onClose: () => void;
}

type Step = "identifier" | "code";

function statusTone(status: BookingDetail["status"]) {
  if (status === "confirmed") return "bg-[#dcfce7] text-[#15803d]";
  if (status === "pending") return "bg-[#fef3c7] text-[#b45309]";
  return "bg-[#f1f5f9] text-[#64748b]";
}

function bookingTitle(booking: BookingDetail) {
  if (booking.bus) return `${booking.bus.route.from} → ${booking.bus.route.to}`;
  if (booking.hotel) return booking.hotel.hotel.name;
  return booking.reference;
}

export default function ManageAccountModal({ open, onClose }: ManageAccountModalProps) {
  const { user, requestOtp, verifyOtp, logout } = useAuth();
  const [step, setStep] = useState<Step>("identifier");
  const [identifier, setIdentifier] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [bookings, setBookings] = useState<BookingDetail[] | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !user) return;

    const controller = new AbortController();
    bookingApi
      .list(undefined, controller.signal)
      .then(setBookings)
      .catch(() => {
        if (!controller.signal.aborted) setBookings([]);
      });

    return () => controller.abort();
  }, [open, user]);

  if (!open) return null;

  const sendCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!identifier.trim() || !acceptedTerms || busy) return;

    setBusy(true);
    setError("");
    try {
      const result = await requestOtp(identifier.trim());
      setChallenge(result);
      setCode("");
      setStep("code");
      setNotice(`We sent a 6-digit code to ${result.sentTo}.`);
    } catch (cause) {
      setError(errorMessage(cause, "We could not send your code. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await requestOtp(identifier.trim());
      setChallenge(result);
      setCode("");
      setNotice(`A new code was sent to ${result.sentTo}.`);
    } catch (cause) {
      setError(errorMessage(cause, "We could not resend your code."));
    } finally {
      setBusy(false);
    }
  };

  const confirmCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!challenge || code.length !== 6 || busy) return;

    setBusy(true);
    setError("");
    try {
      await verifyOtp(challenge.challengeId, code);
      setChallenge(null);
      setCode("");
      setNotice("");
    } catch (cause) {
      setError(errorMessage(cause, "That code is incorrect."));
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
      setStep("identifier");
      setAcceptedTerms(false);
      setIdentifier("");
      setNotice("You have been signed out.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[3px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-account-title"
    >
      <div
        className="relative flex w-full max-w-[900px] overflow-hidden rounded-[18px] bg-[#fafaf9] shadow-[0_30px_100px_rgba(0,0,0,0.35)] max-md:flex-col max-md:max-h-[90vh] max-md:overflow-y-auto"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {/* LEFT PANEL */}
        <section
          className="relative flex w-[42%] shrink-0 bg-[#1c1b1a] bg-cover bg-center p-[36px_30px] max-md:min-h-[300px] max-md:w-full"
          style={{ backgroundImage: "url('https://buupass.com/assets/img/cities/nairobi.jpg')" }}
        >
          <div className="absolute inset-0 bg-black/35" />

          <div className="relative z-10 flex w-full flex-col">
            <div className="flex flex-col items-start gap-[10px]">
              <div className="flex min-h-[56px] items-center justify-center rounded-[18px] border border-[#f7943320] bg-white/[0.96] px-[18px] py-[14px] shadow-[0_16px_28px_rgba(0,0,0,0.12)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/brand/buupass-lg.webp" alt="BuuPass" className="block h-[28px] w-auto" />
              </div>

              <span className="flex items-center gap-2 rounded-full bg-white/[0.12] px-[10px] py-[6px] text-[10px] font-semibold uppercase tracking-[1.4px] text-white/[0.78]">
                Trusted travel booking
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-center py-[28px]">
              <span className="mb-3 block text-[10px] font-bold uppercase tracking-[3px] text-[#e07040]">
                Welcome Back
              </span>

              <h2 className="mb-[14px] font-serif text-[26px] font-normal leading-[31px] tracking-[0.33px] text-white">
                Every journey
                <br />
                <em className="text-[#e07040]">starts here.</em>
              </h2>

              <p className="m-0 text-[13px] leading-[22px] text-white/[0.54]">
                Sign in to manage bookings, receive notification and unlock cashback when you refer friends.
              </p>
            </div>

            <div className="flex items-center gap-[14px] border-t border-white/[0.12] pt-[18px]">
              <Stat value="30M+" label="Travellers" />
              <div className="h-[22px] w-px shrink-0 bg-white/[0.14]" />
              <Stat value="350+" label="Routes" />
              <div className="h-[22px] w-px shrink-0 bg-white/[0.14]" />
              <Stat value="100+" label="Operators" />
            </div>
          </div>
        </section>

        {/* RIGHT PANEL */}
        <section className="relative flex flex-1 flex-col bg-[#fafaf9] p-[44px_36px_36px] max-md:p-[32px_24px_28px]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-[18px] top-[14px] z-10 border-0 bg-transparent px-[6px] py-1 text-[22px] leading-[22px] text-[#9ca3af] transition-colors hover:text-[#1c1b1a]"
          >
            ×
          </button>

          {user ? (
            <div className="flex min-h-[420px] flex-col">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[2.5px] text-[#b0b7c3]">My account</div>
              <h3
                id="manage-account-title"
                className="mb-1 font-serif text-[26px] font-normal leading-[31px] tracking-[0.33px] text-[#1c1b1a]"
              >
                {user.name || user.email || user.phone}
              </h3>
              <p className="mb-5 text-[13px] leading-5 text-[#6b7280]">
                {[user.phone, user.email].filter(Boolean).join(" · ") || "Signed in"}
              </p>

              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-[11px] font-bold uppercase tracking-[1.6px] text-[#374151]">Recent bookings</h4>
                <button
                  type="button"
                  onClick={signOut}
                  disabled={busy}
                  className="text-[12px] font-semibold text-[#b45309] underline disabled:opacity-50"
                >
                  Sign out
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                {bookings === null ? (
                  <p className="rounded-xl border border-[#e5e7eb] bg-white px-4 py-6 text-center text-[12px] text-[#9ca3af]">
                    Loading your bookings…
                  </p>
                ) : bookings.length === 0 ? (
                  <p className="rounded-xl border border-[#e5e7eb] bg-white px-4 py-6 text-center text-[12px] text-[#6b7280]">
                    No bookings yet. Your next trip will show up here.
                  </p>
                ) : (
                  bookings.map((booking) => (
                    <Link
                      key={booking.reference}
                      href={`/bookings/${booking.reference}`}
                      onClick={onClose}
                      className="block rounded-xl border border-[#e5e7eb] bg-white px-4 py-3 transition hover:border-[#e07040]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-[11px] font-bold text-[#1c1b1a]">{booking.reference}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${statusTone(booking.status)}`}
                        >
                          {booking.status}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-3">
                        <span className="truncate text-[12px] font-semibold text-[#374151]">{bookingTitle(booking)}</span>
                        <span className="text-[12px] font-bold text-[#1c1b1a]">
                          {formatMoney(booking.totalCents, booking.currency)}
                        </span>
                      </div>
                    </Link>
                  ))
                )}
              </div>

              {notice && <p className="mt-3 text-[12px] text-[#6b7280]">{notice}</p>}
            </div>
          ) : (
            <div className="flex min-h-[420px] flex-col">
              <div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[2.5px] text-[#b0b7c3]">
                  {step === "identifier" ? "Step 01 / 02" : "Step 02 / 02"}
                </div>

                <h3
                  id="manage-account-title"
                  className="mb-2 font-serif text-[26px] font-normal leading-[31px] tracking-[0.33px] text-[#1c1b1a]"
                >
                  {step === "identifier" ? "Sign in to buupass" : "Enter your code"}
                </h3>

                <p className="mb-[22px] text-[13px] leading-[20.8px] text-[#6b7280]">
                  {step === "identifier"
                    ? "Continue with your mobile number or email — we'll send a one-time code."
                    : notice || "Enter the 6-digit code we sent you."}
                </p>
              </div>

              {step === "identifier" ? (
                <form onSubmit={sendCode} noValidate>
                  <div className="mb-[14px]">
                    <label
                      htmlFor="phone-or-email"
                      className="mb-[6px] block text-[10px] font-bold uppercase tracking-[2px] text-[#374151]"
                    >
                      Mobile Number or Email
                    </label>
                    <input
                      id="phone-or-email"
                      type="text"
                      name="phone_or_email"
                      autoComplete="username"
                      value={identifier}
                      onChange={(event) => setIdentifier(event.target.value)}
                      placeholder="e.g. 0712345678 or you@email.com"
                      className="box-border h-[50px] w-full rounded-[10px] border border-[#e5e7eb] bg-white px-4 text-[14px] text-[#1c1b1a] outline-none transition placeholder:text-[#9ca3af] focus:border-[#e07040] focus:ring-2 focus:ring-[#e07040]/10"
                    />
                  </div>

                  <div className="mb-[18px]">
                    <label className="flex cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(event) => setAcceptedTerms(event.target.checked)}
                        className="mt-[2px] h-4 w-4 shrink-0 cursor-pointer accent-[#e07040]"
                      />
                      <span className="text-[12px] leading-[18px] text-[#6b7280]">
                        By continuing, you agree to receive an OTP via SMS or Email from Buupass to login to your account
                      </span>
                    </label>
                  </div>

                  {error && (
                    <p role="alert" className="mb-3 rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-medium text-[#b91c1c]">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={!identifier.trim() || !acceptedTerms || busy}
                    className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[10px] border-0 text-[14px] font-semibold text-white transition duration-150 disabled:cursor-not-allowed disabled:bg-[#f4b89a] disabled:shadow-[0_2px_30px_rgba(0,0,0,0.1)] enabled:bg-[#e07040] enabled:hover:bg-[#d36135]"
                  >
                    <span>{busy ? "Sending…" : "Send my code"}</span>
                    {!busy && <span className="text-[16px]">→</span>}
                  </button>
                </form>
              ) : (
                <form onSubmit={confirmCode} noValidate>
                  <div className="mb-[14px]">
                    <label
                      htmlFor="otp-code"
                      className="mb-[6px] block text-[10px] font-bold uppercase tracking-[2px] text-[#374151]"
                    >
                      6-digit code
                    </label>
                    <input
                      id="otp-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="000000"
                      className="box-border h-[50px] w-full rounded-[10px] border border-[#e5e7eb] bg-white px-4 text-[20px] font-bold tracking-[8px] text-[#1c1b1a] outline-none transition placeholder:text-[#9ca3af] focus:border-[#e07040] focus:ring-2 focus:ring-[#e07040]/10"
                    />
                  </div>

                  {challenge?.devCode && (
                    <p className="mb-3 rounded-lg bg-[#fffbeb] px-3 py-2 text-[12px] font-medium text-[#92400e]">
                      Sandbox code: <b className="font-mono">{challenge.devCode}</b>
                    </p>
                  )}

                  {error && (
                    <p role="alert" className="mb-3 rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-medium text-[#b91c1c]">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={code.length !== 6 || busy}
                    className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[10px] border-0 text-[14px] font-semibold text-white transition duration-150 disabled:cursor-not-allowed disabled:bg-[#f4b89a] enabled:bg-[#e07040] enabled:hover:bg-[#d36135]"
                  >
                    {busy ? "Verifying…" : "Verify & sign in"}
                  </button>

                  <div className="mt-3 flex items-center justify-between text-[12px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setStep("identifier");
                        setChallenge(null);
                        setError("");
                        setNotice("");
                      }}
                      className="text-[#6b7280] underline"
                    >
                      Use a different number
                    </button>
                    <button type="button" onClick={resendCode} disabled={busy} className="text-[#e07040] underline disabled:opacity-50">
                      Resend code
                    </button>
                  </div>
                </form>
              )}

              <p className="mt-auto pt-[14px] text-[12px] text-[#9ca3af]">
                <a
                  href="/BuuPass_Website_Terms_of_Use.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#6b7280] underline transition-colors hover:text-[#1c1b1a]"
                >
                  Terms &amp; conditions
                </a>
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-[2px]">
      <span className="font-serif text-[15px] font-semibold leading-[15px] text-white">{value}</span>
      <span className="text-[9px] uppercase tracking-[1.5px] text-white/[0.36]">{label}</span>
    </div>
  );
}
