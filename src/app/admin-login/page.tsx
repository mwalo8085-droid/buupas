"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LockIcon } from "@/components/icons";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/v1/auth/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error?.message ?? "Unable to sign in.");
        return;
      }

      setPassword("");
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8fb] px-5">
      <section className="w-full max-w-[420px] rounded-3xl border border-[#e9edf3] bg-white p-7 shadow-[0_24px_60px_-32px_rgba(15,23,42,0.28)] sm:p-9">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#cf2264] text-white">
          <LockIcon className="h-5 w-5" />
        </span>
        <p className="mt-7 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#cf2264]">
          BuuPass admin
        </p>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.04em] text-[#111827]">
          Admin login
        </h1>
        <p className="mt-2 text-[13px] leading-5 text-[#64748b]">
          Sign in with the configured administrator account.
        </p>
        <form onSubmit={login} className="mt-7 space-y-4">
          <label className="block text-[12px] font-extrabold text-[#334155]">
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 h-12 w-full rounded-xl border border-[#dbe2ea] px-3 text-[14px] outline-none focus:border-[#cf2264]"
              required
            />
          </label>
          <label className="block text-[12px] font-extrabold text-[#334155]">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 h-12 w-full rounded-xl border border-[#dbe2ea] px-3 text-[14px] outline-none focus:border-[#cf2264]"
              required
            />
          </label>
          <button
            disabled={busy}
            className="h-12 w-full rounded-xl bg-[#cf2264] text-[13px] font-extrabold text-white disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-[#fef2f2] px-3 py-2 text-[12px] font-bold text-[#b91c1c]"
          >
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
