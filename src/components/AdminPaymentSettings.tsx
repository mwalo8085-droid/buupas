"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { adminPaymentApi, errorMessage } from "@/lib/api";
import type { FinoqTestResult, PaymentMethod, PaymentSettingsView, TestPromptResult, TestPromptStatus } from "@/types/api";

const input =
  "mt-1 h-11 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#111827] outline-none focus:border-[#cf2264] disabled:bg-[#f8fafc]";
const label = "block text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#94a3b8]";

function formatWhen(iso: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });
}

export default function AdminPaymentSettings({ initial }: { initial: PaymentSettingsView }) {
  const [saved, setSaved] = useState(initial);
  const [method, setMethod] = useState<PaymentMethod>(initial.method);
  const [whatsappNumber, setWhatsappNumber] = useState(initial.whatsappNumber);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [secret, setSecret] = useState("");
  const [accountId, setAccountId] = useState(initial.finoq.accountId);
  const [channelId, setChannelId] = useState(initial.finoq.channelId);

  const [useCallback, setUseCallback] = useState(initial.finoq.useCallback);
  const [promptPhone, setPromptPhone] = useState("");
  const [promptAmount, setPromptAmount] = useState("10");
  const [promptCallback, setPromptCallback] = useState(initial.finoq.useCallback);
  const [promptSending, setPromptSending] = useState(false);
  const [promptResult, setPromptResult] = useState<TestPromptResult | null>(null);
  const [promptStatus, setPromptStatus] = useState<TestPromptStatus | null>(null);
  const [promptWatching, setPromptWatching] = useState(false);
  const [test, setTest] = useState<FinoqTestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const finoq = saved.finoq;
  const hasCredentials = Boolean(username || finoq.usernameHint) && Boolean(password || finoq.hasPassword || secret || finoq.hasSecret);

  const credentialFields = () => ({
    username: username || undefined,
    password: password || undefined,
    secret: secret || undefined,
    accountId: accountId || undefined,
    channelId: channelId || undefined,
  });

  const reference = promptResult?.accepted ? promptResult.reference : null;
  useEffect(() => {
    if (!promptWatching || !reference) return;
    let stopped = false;
    const startedAt = Date.now();
    const body = {
      reference,
      username: username || undefined,
      password: password || undefined,
      secret: secret || undefined,
      accountId: accountId || undefined,
      channelId: channelId || undefined,
    };
    const check = async () => {
      try {
        const status = await adminPaymentApi.checkTestPrompt(body);
        if (stopped) return;
        setPromptStatus(status);
        if (status.verdict === "SUCCESS" || status.verdict === "FAILED" || Date.now() - startedAt > 150_000) {
          stopped = true;
          setPromptWatching(false);
        }
      } catch {
        if (!stopped && Date.now() - startedAt > 150_000) {
          stopped = true;
          setPromptWatching(false);
        }
      }
    };
    const timer = window.setInterval(check, 4000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
    // The credential fields are read once when watching starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promptWatching, reference]);

  const sendPrompt = async () => {
    if (promptSending) return;
    setPromptSending(true);
    setPromptResult(null);
    setPromptStatus(null);
    setPromptWatching(false);
    setError("");
    try {
      const result = await adminPaymentApi.sendTestPrompt({
        ...credentialFields(),
        phone: promptPhone,
        amount: Number(promptAmount),
        includeCallback: promptCallback,
      });
      setPromptResult(result);
      if (result.accepted) setPromptWatching(true);
    } catch (cause) {
      setError(errorMessage(cause, "The test prompt could not be sent."));
    } finally {
      setPromptSending(false);
    }
  };

  const runTest = async () => {
    if (testing) return;
    setTesting(true);
    setError("");
    setNotice("");
    try {
      const result = await adminPaymentApi.test(credentialFields());
      setTest(result);
      if (result.detectedAccountId && !accountId) setAccountId(result.detectedAccountId);
      if (!channelId && result.channels.filter((channel) => channel.active).length === 1) {
        setChannelId(result.channels.find((channel) => channel.active)?.id ?? "");
      }
    } catch (cause) {
      setTest(null);
      setError(errorMessage(cause, "The connection test could not be run."));
    } finally {
      setTesting(false);
    }
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const next = await adminPaymentApi.save({ method, whatsappNumber, useCallback, ...credentialFields() });
      setSaved(next);
      setMethod(next.method);
      setWhatsappNumber(next.whatsappNumber);
      setAccountId(next.finoq.accountId);
      setChannelId(next.finoq.channelId);
      setUseCallback(next.finoq.useCallback);
      setUsername("");
      setPassword("");
      setSecret("");
      setNotice(
        next.method === "finoq"
          ? "Saved. Customers now pay with an M-Pesa prompt on their phone."
          : "Saved. Customers pay through WhatsApp.",
      );
    } catch (cause) {
      setError(errorMessage(cause, "The settings could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const removeCredentials = async () => {
    if (saving) return;
    if (!window.confirm("Remove the saved FinoQ credentials? Customers will pay through WhatsApp.")) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const next = await adminPaymentApi.save({ clearFinoq: true });
      setSaved(next);
      setMethod(next.method);
      setAccountId("");
      setChannelId("");
      setTest(null);
      setNotice("FinoQ credentials removed.");
    } catch (cause) {
      setError(errorMessage(cause, "The credentials could not be removed."));
    } finally {
      setSaving(false);
    }
  };

  const optionCard = (value: PaymentMethod, title: string, body: string, badge: string | null) => (
    <button
      type="button"
      onClick={() => setMethod(value)}
      aria-pressed={method === value}
      className={`rounded-2xl border p-5 text-left transition ${
        method === value ? "border-[#cf2264] bg-[#fff5f9] ring-2 ring-[#cf2264]/15" : "border-[#e2e8f0] bg-white hover:border-[#cbd5e1]"
      }`}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-extrabold text-[#111827]">{title}</span>
        <span
          className={`grid h-5 w-5 place-items-center rounded-full border-2 ${
            method === value ? "border-[#cf2264] bg-[#cf2264]" : "border-[#cbd5e1]"
          }`}
          aria-hidden="true"
        >
          {method === value && <i className="h-2 w-2 rounded-full bg-white" />}
        </span>
      </span>
      <span className="mt-2 block text-[12px] leading-5 text-[#64748b]">{body}</span>
      {badge && <span className="mt-3 inline-block rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#475569] ring-1 ring-[#e2e8f0]">{badge}</span>}
    </button>
  );

  const tested = formatWhen(finoq.lastTestedAt);

  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0f172a]">
      <header className="border-b border-[#e9edf3] bg-white px-5 py-5 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-[12px] font-extrabold text-[#64748b] hover:text-[#cf2264]">
              Admin overview
            </Link>
            <span className="text-[#cbd5e1]">/</span>
            <span className="text-[12px] font-extrabold text-[#111827]">Payment setup</span>
          </div>
          <Link href="/" className="hidden text-[12px] font-bold text-[#cf2264] sm:block">
            Open customer site <ArrowRightIcon className="ml-1 inline h-3 w-3" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1100px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">Payments</p>
        <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.04em] text-[#111827]">Payment setup</h1>
        <p className="mt-2 max-w-2xl text-[13px] font-medium text-[#64748b]">
          Choose how customers pay for bookings. Credentials are saved encrypted in the database and are never shown
          again after saving.
        </p>

        <section className="mt-8">
          <h2 className="text-[16px] font-extrabold text-[#111827]">How customers pay</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {optionCard(
              "whatsapp",
              "WhatsApp",
              "The customer sends their booking details to your WhatsApp number and pays you directly. You confirm each booking by hand in Bookings.",
              "Current method",
            )}
            {optionCard(
              "finoq",
              "M-Pesa prompt (FinoQ)",
              "The customer gets an M-Pesa PIN prompt on their phone. The booking is confirmed automatically as soon as the payment goes through.",
              finoq.configured ? (tested ? `Tested ${tested}` : "Credentials saved") : "Not set up yet",
            )}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#e9edf3] bg-white p-5 sm:p-6">
          <h2 className="text-[16px] font-extrabold text-[#111827]">WhatsApp number</h2>
          <p className="mt-1 text-[12px] text-[#94a3b8]">
            Used when customers pay through WhatsApp. Include the country code, for example 254712345678.
            {saved.whatsappFallback && !whatsappNumber ? ` Currently using the number set on the server (${saved.whatsappFallback}).` : ""}
          </p>
          <input
            inputMode="numeric"
            value={whatsappNumber}
            onChange={(event) => setWhatsappNumber(event.target.value)}
            placeholder="254712345678"
            className={`${input} max-w-sm`}
          />
        </section>

        <section className="mt-6 rounded-2xl border border-[#e9edf3] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#111827]">FinoQ credentials</h2>
              <p className="mt-1 max-w-xl text-[12px] text-[#94a3b8]">
                From your FinoQ dashboard under API keys. Leave a field empty to keep what is already saved.
              </p>
            </div>
            {finoq.configured && (
              <button
                type="button"
                onClick={removeCredentials}
                disabled={saving}
                className="h-9 rounded-xl border border-[#fee2e2] px-3 text-[12px] font-extrabold text-[#b91c1c] hover:bg-[#fef2f2]"
              >
                Remove saved credentials
              </button>
            )}
          </div>

          {finoq.lastError && (
            <div role="alert" className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5 text-[12px] text-[#991b1b]">
              <p className="font-extrabold">
                FinoQ refused the last payment attempt{formatWhen(finoq.lastError.at) ? ` (${formatWhen(finoq.lastError.at)})` : ""}
              </p>
              <p className="mt-1 break-words font-mono text-[11px]">{finoq.lastError.message}</p>
            </div>
          )}

          {finoq.unreadable && (
            <p className="mt-4 rounded-xl bg-[#fffbeb] px-3 py-2.5 text-[12px] font-semibold text-[#b45309]">
              The saved credentials could not be read (the server&apos;s secret changed). Enter them again and save.
            </p>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className={label}>
              API username
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder={finoq.usernameHint ? `Saved (${finoq.usernameHint})` : ""}
                autoComplete="off"
                className={input}
              />
            </label>
            <label className={label}>
              API password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={finoq.hasPassword ? "Saved — leave empty to keep" : ""}
                autoComplete="new-password"
                className={input}
              />
            </label>
            <label className={label}>
              API secret (optional)
              <input
                type="password"
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                placeholder={finoq.hasSecret ? "Saved — leave empty to keep" : "Only used if the password is rejected"}
                autoComplete="new-password"
                className={input}
              />
            </label>
            <label className={label}>
              Account ID
              <input
                inputMode="numeric"
                value={accountId}
                onChange={(event) => setAccountId(event.target.value.replace(/\D/g, ""))}
                placeholder="Found automatically by Test connection"
                className={input}
              />
            </label>
            <label className={label}>
              Channel ID
              <input
                inputMode="numeric"
                value={channelId}
                onChange={(event) => setChannelId(event.target.value.replace(/\D/g, ""))}
                placeholder="Pick from the list after testing"
                className={input}
              />
            </label>
          </div>

          <label className="mt-5 flex items-start gap-3 rounded-xl border border-[#e2e8f0] p-3 text-[12px] text-[#475569]">
            <input
              type="checkbox"
              checked={useCallback}
              onChange={(event) => setUseCallback(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#cf2264]"
            />
            <span>
              <b className="text-[#111827]">Send FinoQ a callback address</b> (recommended). FinoQ tells the site the moment a
              payment finishes. Turn this off only if FinoQ refuses payments that include it; the site then checks
              FinoQ for the result instead, which can take longer.
            </span>
          </label>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={runTest}
              disabled={testing || !hasCredentials}
              className="h-11 rounded-xl bg-[#111827] px-5 text-[12px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {testing ? "Testing…" : "Test connection"}
            </button>
            <span className="text-[12px] text-[#94a3b8]">Checks your login and lists your channels. Nothing is saved.</span>
          </div>

          {test && (
            <div className={`mt-4 rounded-xl border p-4 ${test.ok ? "border-[#bbf7d0] bg-[#f0fdf4]" : "border-[#fde68a] bg-[#fffbeb]"}`}>
              <p className={`text-[13px] font-extrabold ${test.ok ? "text-[#15803d]" : "text-[#b45309]"}`}>{test.message}</p>
              {test.accountInfo && (
                <p className="mt-1 break-words text-[12px] text-[#64748b]">
                  FinoQ reports for your account: <span className="font-mono">{test.accountInfo}</span>
                  <br />
                  FinoQ takes a fee on every payment. If that balance is empty or very low, top it up before testing payments.
                </p>
              )}
              {test.authPair === "secret" && (
                <p className="mt-1 text-[12px] text-[#64748b]">Your API secret is what FinoQ accepts as the password.</p>
              )}
              {test.channels.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-[12px]">
                    <thead className="text-[10px] uppercase tracking-wider text-[#94a3b8]">
                      <tr>
                        <th className="py-1 pr-3">Channel ID</th>
                        <th className="py-1 pr-3">Type</th>
                        <th className="py-1 pr-3">Short code</th>
                        <th className="py-1 pr-3">Account</th>
                        <th className="py-1 pr-3">Active</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {test.channels.map((channel) => (
                        <tr key={channel.id} className="border-t border-black/5">
                          <td className="py-2 pr-3 font-bold">{channel.id}</td>
                          <td className="py-2 pr-3">{channel.type}</td>
                          <td className="py-2 pr-3">{channel.shortCode}</td>
                          <td className="py-2 pr-3">{channel.accountNumber || "—"}</td>
                          <td className="py-2 pr-3">{channel.active ? "Yes" : "No"}</td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              disabled={!channel.active}
                              onClick={() => setChannelId(channel.id)}
                              className="rounded-lg bg-white px-2.5 py-1 font-extrabold text-[#cf2264] ring-1 ring-[#e2e8f0] disabled:opacity-40"
                            >
                              {channelId === channel.id ? "Selected" : "Use this"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-[#e9edf3] bg-white p-5 sm:p-6">
          <h2 className="text-[16px] font-extrabold text-[#111827]">Send a test prompt</h2>
          <p className="mt-1 max-w-2xl text-[12px] text-[#94a3b8]">
            Sends a <b>real</b> M-Pesa prompt to a phone you control, with no booking involved, and shows exactly what FinoQ
            answers. If you enter the PIN, that amount is charged. Uses the values typed above, or the saved ones.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_140px]">
            <label className={label}>
              Phone number
              <input
                inputMode="tel"
                value={promptPhone}
                onChange={(event) => setPromptPhone(event.target.value)}
                placeholder="0712345678"
                className={input}
              />
            </label>
            <label className={label}>
              Amount (KES)
              <input
                inputMode="numeric"
                value={promptAmount}
                onChange={(event) => setPromptAmount(event.target.value.replace(/\D/g, ""))}
                className={input}
              />
            </label>
          </div>
          <label className="mt-3 flex items-center gap-2 text-[12px] font-semibold text-[#475569]">
            <input
              type="checkbox"
              checked={promptCallback}
              onChange={(event) => setPromptCallback(event.target.checked)}
              className="h-4 w-4 accent-[#cf2264]"
            />
            Include the callback address (as a real booking does)
          </label>
          <div className="mt-4">
            <button
              type="button"
              onClick={sendPrompt}
              disabled={promptSending || !promptPhone.trim() || !promptAmount}
              className="h-11 rounded-xl bg-[#22c55e] px-5 text-[12px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {promptSending ? "Sending…" : `Send KES ${promptAmount || "…"} test prompt`}
            </button>
          </div>

          {promptResult && (
            <div className={`mt-4 rounded-xl border p-4 ${promptResult.accepted ? "border-[#bbf7d0] bg-[#f0fdf4]" : "border-[#fecaca] bg-[#fef2f2]"}`}>
              <p className={`text-[13px] font-extrabold ${promptResult.accepted ? "text-[#15803d]" : "text-[#b91c1c]"}`}>
                {promptResult.message}
                {promptResult.httpStatus ? ` (HTTP ${promptResult.httpStatus})` : ""}
              </p>
              {promptResult.accepted && (
                <div className="mt-2 text-[12px] text-[#166534]">
                  {promptStatus?.verdict === "SUCCESS" ? (
                    <p className="font-extrabold">
                      Payment confirmed{promptStatus.receipt ? ` (M-Pesa receipt ${promptStatus.receipt})` : ""}. This works.
                    </p>
                  ) : promptStatus?.verdict === "FAILED" ? (
                    <p className="font-extrabold text-[#b91c1c]">The prompt was cancelled or failed on the phone.</p>
                  ) : promptWatching ? (
                    <p>Enter your PIN on the phone. Waiting for FinoQ to report the result…</p>
                  ) : (
                    <p>No final result was reported within 2.5 minutes. If the money moved, FinoQ&apos;s lookups are lagging.</p>
                  )}
                  {promptStatus && (
                    <ul className="mt-2 list-disc pl-5 font-mono text-[11px]">
                      {promptStatus.sources.map((source) => (
                        <li key={source.label}>
                          {source.label}: {source.outcome}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <details className="mt-3 text-[11px] text-[#475569]">
                <summary className="cursor-pointer font-bold">What was sent, and what FinoQ answered</summary>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-white p-3 font-mono">
{JSON.stringify({ sent: promptResult.requestSent, answer: promptResult.answer }, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-[#e9edf3] bg-[#fafbfd] p-5 text-[12px] leading-5 text-[#64748b] sm:p-6">
          <p className="font-extrabold text-[#111827]">How it works</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Switching to FinoQ is only allowed after the connection test passes, so customers never see a broken payment screen.</li>
            <li>FinoQ tells the site when a payment finishes using an address the site creates for every payment. Nothing needs to be set up in FinoQ for this.</li>
            <li>If you ever change the method back to WhatsApp, bookings keep working as before and you confirm them from Bookings.</li>
          </ul>
        </section>

        {error && <p role="alert" className="mt-6 rounded-xl bg-[#fef2f2] px-4 py-3 text-[13px] font-semibold text-[#b91c1c]">{error}</p>}
        {notice && <p role="status" className="mt-6 rounded-xl bg-[#f0fdf4] px-4 py-3 text-[13px] font-semibold text-[#15803d]">{notice}</p>}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="h-12 rounded-xl bg-[#cf2264] px-7 text-[13px] font-extrabold text-white shadow-[0_10px_22px_-12px_rgba(207,34,100,0.8)] hover:bg-[#b81d58] disabled:cursor-not-allowed disabled:bg-[#f2a9c3]"
          >
            {saving ? "Saving…" : "Save settings"}
          </button>
          <span className="text-[12px] text-[#94a3b8]">
            Active now: <b className="text-[#111827]">{saved.method === "finoq" ? "M-Pesa prompt (FinoQ)" : "WhatsApp"}</b>
          </span>
        </div>
      </main>
    </div>
  );
}
