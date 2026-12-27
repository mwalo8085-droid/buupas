"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage, mpesaApi } from "@/lib/api";

type Phase = "idle" | "sending" | "waiting" | "failed" | "timeout";

const POLL_MS = 4000;
const GIVE_UP_AFTER_MS = 150_000;

/**
 * Pay with an M-Pesa prompt: the customer confirms their number, we send the prompt, and the page
 * checks every few seconds until the payment is confirmed (the booking then turns confirmed).
 */
export default function MpesaPayPanel({
  reference,
  accessToken,
  defaultPhone,
  amountLabel,
  onPaid,
}: {
  reference: string;
  accessToken?: string;
  defaultPhone: string;
  amountLabel: string;
  /** Called once the payment is confirmed so the page can reload the booking. */
  onPaid: () => void;
}) {
  const [phone, setPhone] = useState(defaultPhone);
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const paymentId = useRef<string | null>(null);
  const startedAt = useRef(0);
  const onPaidRef = useRef(onPaid);
  useEffect(() => {
    onPaidRef.current = onPaid;
  }, [onPaid]);

  useEffect(() => {
    if (phase !== "waiting") return;
    const controller = new AbortController();
    let stopped = false;

    const check = async () => {
      if (stopped || !paymentId.current) return;
      try {
        const status = await mpesaApi.status(reference, paymentId.current, accessToken, controller.signal);
        if (stopped) return;
        if (status.status === "succeeded") {
          stopped = true;
          onPaidRef.current();
        } else if (status.status === "failed") {
          stopped = true;
          setMessage(status.failureReason ?? "The payment was not completed.");
          setPhase("failed");
        } else if (Date.now() - startedAt.current > GIVE_UP_AFTER_MS) {
          stopped = true;
          setPhase("timeout");
        }
      } catch {
        // A hiccup in the connection must not end the wait; the next check will try again.
        if (!stopped && Date.now() - startedAt.current > GIVE_UP_AFTER_MS) {
          stopped = true;
          setPhase("timeout");
        }
      }
    };

    const timer = window.setInterval(check, POLL_MS);
    void check();
    return () => {
      stopped = true;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [phase, reference, accessToken]);

  const send = useCallback(async () => {
    setMessage("");
    setPhase("sending");
    try {
      const started = await mpesaApi.start(reference, phone, accessToken);
      paymentId.current = started.paymentId;
      startedAt.current = Date.now();
      setPhase("waiting");
    } catch (cause) {
      setMessage(errorMessage(cause, "We could not send the M-Pesa prompt."));
      setPhase("failed");
    }
  }, [reference, phone, accessToken]);

  const checkAgain = () => {
    startedAt.current = Date.now();
    setPhase("waiting");
  };

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-[#86efac] bg-[#f0fdf4] p-3">
      {phase === "waiting" ? (
        <div role="status" className="space-y-2 text-[12px] font-semibold text-[#166534]">
          <p className="flex items-center gap-2 text-[13px] font-extrabold">
            <span className="h-3 w-3 animate-pulse rounded-full bg-[#22c55e]" aria-hidden="true" />
            Check your phone
          </p>
          <p>
            An M-Pesa prompt for <b>{amountLabel}</b> was sent to <b className="font-mono">{phone}</b>. Enter your M-Pesa
            PIN to pay. This page updates by itself once the payment goes through.
          </p>
        </div>
      ) : phase === "timeout" ? (
        <div role="status" className="space-y-3 text-[12px] font-semibold text-[#92400e]">
          <p>
            We have not received your payment yet. If you already paid, give it a minute: your booking confirms by
            itself. Otherwise you can try again.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={checkAgain} className="h-10 flex-1 rounded-xl bg-[#22c55e] text-[12px] font-extrabold text-white">
              Check again
            </button>
            <button type="button" onClick={() => setPhase("idle")} className="h-10 flex-1 rounded-xl border border-[#fcd34d] bg-white text-[12px] font-extrabold text-[#92400e]">
              Send another prompt
            </button>
          </div>
        </div>
      ) : (
        <>
          <label className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#166534]">
            M-Pesa phone number
            <input
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="0712345678"
              className="mt-1 h-11 w-full rounded-xl border border-[#bbf7d0] bg-white px-3 text-[14px] font-bold text-[#111827] outline-none focus:border-[#22c55e]"
            />
          </label>
          <button
            type="button"
            onClick={send}
            disabled={phase === "sending" || phone.trim() === ""}
            className="h-11 w-full rounded-xl bg-[#22c55e] text-[13px] font-extrabold text-white transition-colors hover:bg-[#16a34a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {phase === "sending" ? "Sending prompt…" : `Pay ${amountLabel} with M-Pesa`}
          </button>
          <p className="text-[11px] font-semibold text-[#166534]">
            You will get a prompt on this phone. Enter your M-Pesa PIN to pay.
          </p>
        </>
      )}
      {phase === "failed" && message && (
        <p role="alert" className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]">
          {message} You can try again.
        </p>
      )}
    </div>
  );
}
