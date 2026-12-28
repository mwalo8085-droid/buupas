/**
 * Admin-managed payments: encrypted credentials, WhatsApp vs FinoQ, the STK push, the callback,
 * and the cases where FinoQ's status lookup lags behind the real payment. FinoQ itself is
 * simulated by replacing fetch; the database is real Postgres (PGlite).
 */
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL = "postgres://test:test@localhost/test";
delete process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER;

import { resetTestDatabase } from "../test/pg-shim";
import { all, createPool, one, run } from "./db";
import { runMigrations } from "./migrate";
import { addDays, todayInNairobi } from "./time";
import { createBusBooking, getBookingRow } from "./services/bookings";
import { searchTrips } from "./services/bus";
import {
  callbackUrlFor,
  classifyOutcome,
  getMpesaPaymentStatus,
  getPaymentConfig,
  getPaymentSettingsView,
  handleFinoqCallback,
  checkTestPrompt,
  savePaymentSettings,
  sendTestPrompt,
  startMpesaPayment,
  testPaymentSettings,
} from "./services/payment-gateway";
import { decryptSecret, encryptSecret, signValue, verifySignedValue } from "./services/secure-settings";
import { GET as configRoute } from "@/app/api/v1/payments/config/route";
import { POST as startRoute, GET as statusRoute } from "@/app/api/v1/bookings/[reference]/mpesa/route";
import { POST as callbackRoute } from "@/app/api/v1/finoq/callback/route";

type Call = { url: string; method: string; auth: string; body: Record<string, unknown> | null };

const calls: Call[] = [];
const finoq = {
  password: "apipass",
  secret: "thesecret",
  accountId: 63 as number | null,
  channelActive: true,
  paymentsStatus: 201,
  paymentsBody: { success: true, status: "QUEUED", reference: "REF-1", CheckoutRequestID: "29119" } as unknown,
  globalStatus: { ResultCode: "-1", ResultDesc: "The transaction is still under processing" } as unknown,
  transactions: { transactions: [] as unknown[] } as unknown,
  /** Simulates an account that FinoQ only lets send payments without a callback address. */
  rejectCallback: false,
};

const basic = (user: string, pass: string) => "Basic " + Buffer.from(`${user}:${pass}`).toString("base64");

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

beforeAll(async () => {
  await resetTestDatabase();
  await runMigrations(createPool("unpooled"), { seed: "force" });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const call: Call = {
      url: url.pathname + url.search,
      method: init?.method ?? "GET",
      auth: new Headers(init?.headers).get("authorization") ?? "",
      body: init?.body ? JSON.parse(String(init.body)) : null,
    };
    calls.push(call);
    const okAuth = [basic("apiuser", finoq.password), basic("apiuser", finoq.secret)].includes(call.auth);
    if (!okAuth) return reply(401, { error_message: "invalid credentials" });
    if (call.auth === basic("apiuser", finoq.password) && finoq.password === "") return reply(401, {});

    if (url.pathname === "/api/v2/payment_channels") {
      return reply(200, {
        payment_channels: [
          { id: 8949, account_id: finoq.accountId, channel_type: "paybill", short_code: " 654321 ", account_number: "1234", is_active: finoq.channelActive, description: "Main" },
          { id: 1389, account_id: finoq.accountId, channel_type: "till", short_code: "445566", account_number: "445566", is_active: false, description: "Old" },
        ],
      });
    }
    const balance = /^\/api\/global\/accounts\/(\d+)\/balance$/.exec(url.pathname);
    if (balance) {
      // Only the real account (63) may be used by this API key.
      return balance[1] === "63"
        ? reply(200, { balance: 100, currency: "KES" })
        : reply(403, { error_code: "role_forbidden", error_message: "You are not permitted to perform request" });
    }
    if (url.pathname === "/api/v2/payments") {
      if (call.body?.account_id !== 63) {
        return reply(403, { error_code: "role_forbidden", error_message: "You are not permitted to perform request", status_code: 403 });
      }
      if (finoq.rejectCallback && call.body?.callback_url) {
        return reply(403, { error_code: "forbidden", error_message: "You are not permitted to perform request" });
      }
      return reply(finoq.paymentsStatus, finoq.paymentsBody);
    }
    if (url.pathname === "/api/global/transaction-status") return reply(200, finoq.globalStatus);
    if (url.pathname === "/api/v2/transactions") return reply(200, finoq.transactions);
    return reply(404, {});
  });
});

afterAll(() => vi.unstubAllGlobals());

const creds = { username: "apiuser", password: "apipass", channelId: "8949" };

async function enableFinoq() {
  return await savePaymentSettings({ ...creds, method: "finoq" });
}

let nextSeat = 1;
async function newBooking() {
  const date = addDays(todayInNairobi(), 6);
  const trip = (await searchTrips({ from: "Nairobi", to: "Nakuru", date, passengers: 1 })).trips[0];
  return await createBusBooking(null, {
    scheduleId: trip.scheduleId,
    travelDate: date,
    seats: [{ seatNumber: nextSeat++, passengerName: "Jane Doe" }],
    contact: { name: "Jane Doe", phone: "0712345678" },
  });
}

const ORIGIN = "https://buupass.example";
const startFor = (booking: { reference: string; accessToken?: string | null }, phone: unknown = "0712345678") =>
  startMpesaPayment({
    reference: booking.reference,
    userId: null,
    accessToken: booking.accessToken ?? null,
    phone,
    origin: ORIGIN,
  });

beforeEach(() => {
  calls.length = 0;
  finoq.paymentsStatus = 201;
  finoq.paymentsBody = { success: true, status: "QUEUED", reference: "REF-1", CheckoutRequestID: "29119" };
  finoq.globalStatus = { ResultCode: "-1", ResultDesc: "The transaction is still under processing" };
  finoq.transactions = { transactions: [] };
  finoq.rejectCallback = false;
});

describe("secure storage", () => {
  it("encrypts secrets and rejects tampering or a different key", () => {
    const blob = encryptSecret("hunter2");
    expect(blob.startsWith("v1:")).toBe(true);
    expect(blob).not.toContain("hunter2");
    expect(decryptSecret(blob)).toBe("hunter2");
    expect(decryptSecret(blob.slice(0, -4) + "AAAA")).toBeNull();
    expect(decryptSecret("plain text")).toBeNull();
    process.env.SETTINGS_ENCRYPTION_KEY = "another key";
    expect(decryptSecret(blob)).toBeNull();
    delete process.env.SETTINGS_ENCRYPTION_KEY;
    expect(decryptSecret(blob)).toBe("hunter2");
  });

  it("signs values so tokens cannot be forged", () => {
    const token = signValue("abc");
    expect(verifySignedValue("abc", token)).toBe(true);
    expect(verifySignedValue("abd", token)).toBe(false);
    expect(verifySignedValue("abc", "00" + token.slice(2))).toBe(false);
    expect(verifySignedValue("abc", null)).toBe(false);
  });
});

describe("choosing how customers pay", () => {
  it("defaults to WhatsApp", async () => {
    expect(await getPaymentConfig()).toEqual({ method: "whatsapp", whatsappNumber: "" });
  });

  it("keeps the WhatsApp number the admin saves, digits only", async () => {
    const view = await savePaymentSettings({ whatsappNumber: "+254 712-345 678" });
    expect(view.whatsappNumber).toBe("254712345678");
    expect((await getPaymentConfig()).whatsappNumber).toBe("254712345678");
    await expect(savePaymentSettings({ whatsappNumber: "12" })).rejects.toMatchObject({ status: 400 });
  });

  it("refuses FinoQ until the credentials are filled in", async () => {
    await expect(savePaymentSettings({ method: "finoq" })).rejects.toMatchObject({ status: 400 });
    await expect(savePaymentSettings({ method: "nope" })).rejects.toMatchObject({ status: 400 });
  });

  it("refuses FinoQ when the credentials do not work, and stays on WhatsApp", async () => {
    await expect(savePaymentSettings({ ...creds, password: "wrong", method: "finoq" })).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining("rejected these credentials"),
    });
    expect((await getPaymentConfig()).method).toBe("whatsapp");
  });

  it("refuses FinoQ when the channel is not on the account", async () => {
    await expect(savePaymentSettings({ ...creds, channelId: "999", method: "finoq" })).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining("not on this account"),
    });
  });

  it("saves working credentials encrypted, finds the account id, and switches on FinoQ", async () => {
    const view = await enableFinoq();
    expect(view.method).toBe("finoq");
    expect(view.finoq).toMatchObject({
      configured: true,
      accountId: "63",
      channelId: "8949",
      hasPassword: true,
      hasSecret: false,
      authPair: "password",
      unreadable: false,
    });
    expect(view.finoq.usernameHint).toBe("ap••••er");
    expect((await getPaymentConfig()).method).toBe("finoq");

    // The admin view never carries a password or secret.
    const text = JSON.stringify(view);
    expect(text).not.toContain("apipass");

    // In the database the secrets are ciphertext, not the typed text.
    const rows = await all<{ key: string; value: string }>("SELECT key, value FROM system_settings WHERE key LIKE 'finoq_%'");
    const stored = rows.map((row) => row.value).join("|");
    expect(stored).not.toContain("apipass");
    expect(stored).not.toContain("apiuser");
    expect(rows.find((row) => row.key === "finoq_password")?.value.startsWith("v1:")).toBe(true);
  });

  it("keeps saved secrets when the form leaves them blank", async () => {
    const view = await savePaymentSettings({ password: "", whatsappNumber: "254700000001" });
    expect(view.finoq.hasPassword).toBe(true);
    expect(view.method).toBe("finoq");
  });

  it("uses the API secret when the password is rejected, and remembers which worked", async () => {
    await savePaymentSettings({ method: "whatsapp", clearFinoq: true });
    const view = await savePaymentSettings({ ...creds, password: "wrongpass", secret: "thesecret", method: "finoq" });
    expect(view.finoq.authPair).toBe("secret");
    await savePaymentSettings({ method: "whatsapp", clearFinoq: true });
  });

  it("tests typed-in credentials without saving, and lists channels", async () => {
    const result = await testPaymentSettings({ username: "apiuser", password: "apipass" });
    expect(result.channels.map((channel) => channel.id)).toEqual(["8949", "1389"]);
    expect(result.channels[0]).toMatchObject({ shortCode: "654321", active: true });
    expect(result.detectedAccountId).toBe("63");
    expect(result.accountInfo).toContain("100");
    expect(result.ok).toBe(false);
    expect(result.message).toContain("Choose which channel");
    expect((await getPaymentSettingsView()).finoq.configured).toBe(false);
  });

  it("clearing credentials removes them and returns to WhatsApp", async () => {
    await enableFinoq();
    const view = await savePaymentSettings({ clearFinoq: true });
    expect(view.method).toBe("whatsapp");
    expect(view.finoq).toMatchObject({ configured: false, hasPassword: false, accountId: "" });
    expect(await one("SELECT 1 FROM system_settings WHERE key = 'finoq_password'")).toBeUndefined();
  });

  it("falls back to WhatsApp if the stored method is finoq but the credentials are gone", async () => {
    await enableFinoq();
    await run("DELETE FROM system_settings WHERE key = 'finoq_password'");
    expect((await getPaymentConfig()).method).toBe("whatsapp");
  });
});

describe("the M-Pesa prompt", () => {
  it("is refused while WhatsApp is the chosen method", async () => {
    await savePaymentSettings({ method: "whatsapp", clearFinoq: true });
    const booking = await newBooking();
    await expect(startFor(booking)).rejects.toMatchObject({ status: 409, code: "mpesa_unavailable" });
  });

  it("sends the prompt with the account, channel, our payment id and a signed callback", async () => {
    await enableFinoq();
    const booking = await newBooking();
    calls.length = 0;
    const started = await startFor(booking, "+254712345678");

    const post = calls.find((call) => call.url === "/api/v2/payments");
    expect(post?.auth).toBe(basic("apiuser", "apipass"));
    expect(post?.body).toMatchObject({
      amount: booking.totalCents / 100,
      phone_number: "0712345678",
      provider: "m-pesa",
      channel_id: 8949,
      account_id: 63,
      external_reference: started.paymentId,
    });
    const callback = new URL(String(post?.body?.callback_url));
    expect(callback.origin).toBe(ORIGIN);
    expect(callback.pathname).toBe("/api/v1/finoq/callback");
    expect(callback.searchParams.get("p")).toBe(started.paymentId);
    expect(verifySignedValue(`finoq-callback:${started.paymentId}`, callback.searchParams.get("t"))).toBe(true);

    const payment = await one<{ status: string; provider_ref: string; phone: string; provider: string }>(
      "SELECT * FROM payments WHERE id = ?",
      started.paymentId,
    );
    expect(payment).toMatchObject({ status: "pending", provider_ref: "REF-1", phone: "0712345678", provider: "mpesa" });
  });

  it("holds the seats for at least ten minutes after the prompt", async () => {
    const booking = await newBooking();
    await run("UPDATE bookings SET expires_at = ? WHERE reference = ?", new Date(Date.now() + 60_000).toISOString(), booking.reference);
    await startFor(booking);
    const row = await getBookingRow(booking.reference);
    expect(Date.parse(row!.expires_at!)).toBeGreaterThan(Date.now() + 9 * 60_000);
  });

  it("needs the booking's secret link, and a Kenyan number", async () => {
    const booking = await newBooking();
    await expect(startFor({ reference: booking.reference, accessToken: null })).rejects.toMatchObject({ status: 401 });
    await expect(startFor({ reference: booking.reference, accessToken: "bpt_wrong" })).rejects.toMatchObject({ status: 401 });
    await expect(startFor(booking, "12345")).rejects.toMatchObject({ status: 400 });
    await expect(startFor(booking, null)).rejects.toMatchObject({ status: 400 });
  });

  it("limits how fast prompts can be sent, then allows a retry", async () => {
    const booking = await newBooking();
    const first = await startFor(booking);
    await expect(startFor(booking)).rejects.toMatchObject({ status: 429 });

    await run("UPDATE payments SET created_at = ? WHERE id = ?", new Date(Date.now() - 120_000).toISOString(), first.paymentId);
    const second = await startFor(booking);
    expect(second.paymentId).not.toBe(first.paymentId);
    const old = await one<{ status: string }>("SELECT status FROM payments WHERE id = ?", first.paymentId);
    expect(old?.status).toBe("failed");
  });

  it("caps the attempts per booking", async () => {
    const booking = await newBooking();
    for (let i = 0; i < 6; i += 1) {
      await run("UPDATE payments SET created_at = ? WHERE booking_id = (SELECT id FROM bookings WHERE reference = ?)", "2000-01-01T00:00:00.000Z", booking.reference);
      await startFor(booking);
    }
    await run("UPDATE payments SET created_at = ? WHERE booking_id = (SELECT id FROM bookings WHERE reference = ?)", "2000-01-01T00:00:00.000Z", booking.reference);
    await expect(startFor(booking)).rejects.toMatchObject({ status: 429 });
  });

  it("does not leave a pending payment when FinoQ refuses, and keeps the real reason for the admin", async () => {
    finoq.paymentsStatus = 400;
    finoq.paymentsBody = { error_message: "The channel is not active" };
    const booking = await newBooking();
    await expect(startFor(booking)).rejects.toMatchObject({ status: 409, code: "payment_gateway_error" });
    const row = await one<{ status: string; failure_reason: string }>(
      "SELECT p.status, p.failure_reason FROM payments p JOIN bookings b ON b.id = p.booking_id WHERE b.reference = ?",
      booking.reference,
    );
    expect(row?.status).toBe("failed");
    expect(row?.failure_reason).toContain("channel is not active");

    // The administrator is shown FinoQ's own words, and the note clears after the next success.
    const view = await getPaymentSettingsView();
    expect(view.finoq.lastError?.message).toContain("channel is not active");
    finoq.paymentsStatus = 201;
    finoq.paymentsBody = { success: true, status: "QUEUED", reference: "REF-OK" };
    await startFor(await newBooking());
    expect((await getPaymentSettingsView()).finoq.lastError).toBeNull();
  });

  it("calls an amount too small only when it really is small, and never for a normal fare", async () => {
    finoq.paymentsStatus = 400;
    finoq.paymentsBody = { error_message: "the transaction amount is insufficient as it wont cater for cost: (4.62)" };

    const tiny = await newBooking();
    await run("UPDATE bookings SET total_cents = 500 WHERE reference = ?", tiny.reference);
    await expect(startFor(tiny)).rejects.toMatchObject({ message: "This amount is too small to pay by M-Pesa." });

    // The same words for a KES 2,100 fare mean something else (for example the fee cannot be covered).
    const normal = await newBooking();
    await run("UPDATE bookings SET total_cents = 210000 WHERE reference = ?", normal.reference);
    await expect(startFor(normal)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining("could not start the M-Pesa prompt"),
    });
    const error = (await getPaymentSettingsView()).finoq.lastError?.message ?? "";
    expect(error).toContain("insufficient");
    expect(error).toContain("balance of your FinoQ account");
  });

  it("explains a gateway outage to the customer", async () => {
    finoq.paymentsStatus = 500;
    finoq.paymentsBody = { error_code: "sql_failed", error_message: "Failed to perform request. Please try again" };
    await expect(startFor(await newBooking())).rejects.toMatchObject({ status: 502 });
  });
});

describe("callbacks", () => {
  async function pendingPayment() {
    await enableFinoq();
    const booking = await newBooking();
    const { paymentId } = await startFor(booking);
    const tokenFor = (id: string) => signValue(`finoq-callback:${id}`);
    return { booking, paymentId, token: tokenFor(paymentId) };
  }
  const success = (paymentId: string, amount: number) => ({
    status: true,
    response: { Status: "Success", Amount: amount, ExternalReference: paymentId, MpesaReceiptNumber: "ULQMN75Q2D", ResultCode: 0 },
  });

  it("rejects callbacks without the signed token", async () => {
    const { booking, paymentId, token } = await pendingPayment();
    const body = success(paymentId, booking.totalCents / 100);
    await expect(handleFinoqCallback(paymentId, null, body)).rejects.toMatchObject({ status: 403 });
    await expect(handleFinoqCallback(paymentId, "deadbeef", body)).rejects.toMatchObject({ status: 403 });
    await expect(handleFinoqCallback("another-payment", token, body)).rejects.toMatchObject({ status: 403 });
    expect((await getBookingRow(booking.reference))?.status).toBe("pending");
  });

  it("confirms the booking when a signed success callback arrives, and is safe to repeat", async () => {
    const { booking, paymentId, token } = await pendingPayment();
    const body = success(paymentId, booking.totalCents / 100);
    await handleFinoqCallback(paymentId, token, body);
    await handleFinoqCallback(paymentId, token, body);

    const row = await getBookingRow(booking.reference);
    expect(row).toMatchObject({ status: "confirmed", confirmed_by: "mpesa", expires_at: null });
    const payment = await one<{ status: string; provider_ref: string }>("SELECT * FROM payments WHERE id = ?", paymentId);
    expect(payment).toMatchObject({ status: "succeeded", provider_ref: "ULQMN75Q2D" });
  });

  it("does not confirm when less money than the fare was paid", async () => {
    const { booking, paymentId, token } = await pendingPayment();
    await handleFinoqCallback(paymentId, token, success(paymentId, 1));
    expect((await getBookingRow(booking.reference))?.status).toBe("pending");
    const payment = await one<{ status: string; failure_reason: string }>("SELECT * FROM payments WHERE id = ?", paymentId);
    expect(payment?.status).toBe("failed");
    expect(payment?.failure_reason).toContain("Amount mismatch");
  });

  it("ignores a callback that names a different payment", async () => {
    const { booking, paymentId, token } = await pendingPayment();
    await handleFinoqCallback(paymentId, token, success("some-other-payment", booking.totalCents / 100));
    expect((await getBookingRow(booking.reference))?.status).toBe("pending");
  });

  it("marks a failed prompt as failed but keeps the booking open for a retry", async () => {
    const { booking, paymentId, token } = await pendingPayment();
    await handleFinoqCallback(paymentId, token, { status: false, response: { Status: "Failed", ResultCode: 1032, ResultDesc: "Request cancelled by user", ExternalReference: paymentId } });
    expect((await getBookingRow(booking.reference))?.status).toBe("pending");
    const status = await getMpesaPaymentStatus({ reference: booking.reference, userId: null, accessToken: booking.accessToken ?? null, paymentId });
    expect(status).toMatchObject({ status: "failed", failureReason: "The payment was cancelled on your phone.", bookingStatus: "pending" });
  });

  it("still confirms when a success arrives after the prompt was marked unanswered", async () => {
    const { booking, paymentId, token } = await pendingPayment();
    await run("UPDATE payments SET status = 'failed', failure_reason = 'No response to the M-Pesa prompt.' WHERE id = ?", paymentId);
    await handleFinoqCallback(paymentId, token, success(paymentId, booking.totalCents / 100));
    expect((await getBookingRow(booking.reference))?.status).toBe("confirmed");
  });

  it("flags money that arrives after the seats were released", async () => {
    const { booking, paymentId, token } = await pendingPayment();
    await run("UPDATE bookings SET status = 'expired' WHERE reference = ?", booking.reference);
    await handleFinoqCallback(paymentId, token, success(paymentId, booking.totalCents / 100));
    expect((await getBookingRow(booking.reference))?.status).toBe("expired");
    const payment = await one<{ status: string; failure_reason: string }>("SELECT * FROM payments WHERE id = ?", paymentId);
    expect(payment).toMatchObject({ status: "succeeded" });
    expect(payment?.failure_reason).toContain("Paid after the booking was expired");
  });

  it("asks FinoQ directly when the callback body cannot be read", async () => {
    const { booking, paymentId, token } = await pendingPayment();
    finoq.globalStatus = { ResultCode: "0", ResultDesc: "The service request is processed successfully." };
    await handleFinoqCallback(paymentId, token, {});
    expect((await getBookingRow(booking.reference))?.status).toBe("confirmed");
  });
});

describe("checking with FinoQ when no callback arrives", () => {
  async function pending() {
    await enableFinoq();
    const booking = await newBooking();
    const { paymentId } = await startFor(booking);
    const poll = () => getMpesaPaymentStatus({ reference: booking.reference, userId: null, accessToken: booking.accessToken ?? null, paymentId });
    return { booking, paymentId, poll };
  }

  it("stays pending while every lookup says it is still processing", async () => {
    const { poll, booking } = await pending();
    expect(await poll()).toMatchObject({ status: "pending", bookingStatus: "pending" });
    expect((await getBookingRow(booking.reference))?.status).toBe("pending");
  });

  it("confirms from the Safaricom-style answer", async () => {
    const { poll } = await pending();
    finoq.globalStatus = { ResultCode: "0", ResultDesc: "The service request is processed successfully." };
    expect(await poll()).toMatchObject({ status: "succeeded", bookingStatus: "confirmed" });
  });

  it("confirms from the transaction list even while the status lookup says it is still processing", async () => {
    const { poll, booking } = await pending();
    finoq.transactions = {
      transactions: [
        { reference: "OTHER", status: "failed" },
        { reference: "REF-1", provider_reference: "ULQMN75Q2D", amount: booking.totalCents / 100, status: "success" },
      ],
    };
    expect(await poll()).toMatchObject({ status: "succeeded", bookingStatus: "confirmed" });
    const payment = await one<{ provider_ref: string }>("SELECT provider_ref FROM payments WHERE booking_id = (SELECT id FROM bookings WHERE reference = ?)", booking.reference);
    expect(payment?.provider_ref).toBe("ULQMN75Q2D");
  });

  it("reports a cancelled prompt and lets the customer try again", async () => {
    const { poll } = await pending();
    finoq.globalStatus = { ResultCode: "1032", ResultDesc: "Request cancelled by user" };
    expect(await poll()).toMatchObject({ status: "failed", failureReason: "The payment was cancelled on your phone.", bookingStatus: "pending" });
  });

  it("checks FinoQ at most every few seconds however fast the page polls", async () => {
    const { poll } = await pending();
    calls.length = 0;
    await poll();
    const firstRound = calls.length;
    await poll();
    await poll();
    expect(firstRound).toBeGreaterThan(0);
    expect(calls.length).toBe(firstRound);
  });

  it("only shows a payment to the booking it belongs to", async () => {
    const { paymentId } = await pending();
    const other = await newBooking();
    await expect(
      getMpesaPaymentStatus({ reference: other.reference, userId: null, accessToken: other.accessToken ?? null, paymentId }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe("reading answers", () => {
  it("classifies the shapes FinoQ and Safaricom use", () => {
    expect(classifyOutcome({ status: "SUCCESS" })).toBe("SUCCESS");
    expect(classifyOutcome({ data: { status: "Success" } })).toBe("SUCCESS");
    expect(classifyOutcome({ response: { Status: "Failed", ResultCode: 1 } })).toBe("FAILED");
    expect(classifyOutcome({ status: "QUEUED" })).toBe("PENDING");
    expect(classifyOutcome({ ResultCode: "0" })).toBe("SUCCESS");
    expect(classifyOutcome({ ResultCode: "-1", ResultDesc: "The transaction is still under processing" })).toBe("PENDING");
    expect(classifyOutcome({ ResultCode: "2001" })).toBe("FAILED");
    expect(classifyOutcome({ hello: "world" })).toBe("UNKNOWN");
    expect(classifyOutcome("text")).toBe("UNKNOWN");
  });

  it("builds a callback address on the public origin", () => {
    expect(callbackUrlFor("https://x.example/", "abc")).toMatch(/^https:\/\/x\.example\/api\/v1\/finoq\/callback\?p=abc&t=[0-9a-f]{64}$/);
  });
});

describe("HTTP routes", () => {
  const ctx = (reference: string) => ({ params: Promise.resolve({ reference }) });

  it("serves the public payment config without any secret", async () => {
    await enableFinoq();
    const response = await configRoute(new NextRequest("https://buupass.example/api/v1/payments/config"), {});
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ method: "finoq", whatsappNumber: expect.any(String) });
    expect(JSON.stringify(body)).not.toContain("apipass");
  });

  it("sends the prompt, builds the callback from the site's public address, and confirms on the signed callback", async () => {
    await enableFinoq();
    const booking = await newBooking();
    const headers = {
      "content-type": "application/json",
      "x-access-token": String(booking.accessToken),
      "x-forwarded-host": "www.buupass.example",
      "x-forwarded-proto": "https",
    };
    calls.length = 0;
    const started = await startRoute(
      new NextRequest(`https://internal/api/v1/bookings/${booking.reference}/mpesa`, {
        method: "POST",
        headers,
        body: JSON.stringify({ phone: "0712345678" }),
      }),
      ctx(booking.reference),
    );
    expect(started.status).toBe(201);
    const { payment } = await started.json();
    const sent = calls.find((call) => call.url === "/api/v2/payments");
    const callback = new URL(String(sent?.body?.callback_url));
    expect(callback.origin).toBe("https://www.buupass.example");

    // The booking page polls: still pending.
    const pending = await statusRoute(
      new NextRequest(`https://internal/api/v1/bookings/${booking.reference}/mpesa?paymentId=${payment.paymentId}`, { headers }),
      ctx(booking.reference),
    );
    expect((await pending.json()).payment).toMatchObject({ status: "pending", bookingStatus: "pending" });

    // A forged callback is refused...
    const forged = await callbackRoute(
      new NextRequest(`https://x/api/v1/finoq/callback?p=${payment.paymentId}&t=${"0".repeat(64)}`, {
        method: "POST",
        body: JSON.stringify({ status: "SUCCESS" }),
      }),
      {},
    );
    expect(forged.status).toBe(403);
    expect((await getBookingRow(booking.reference))?.status).toBe("pending");

    // ...and the one FinoQ was given works.
    const real = await callbackRoute(
      new NextRequest(callback.toString(), {
        method: "POST",
        body: JSON.stringify({ status: true, response: { Status: "Success", Amount: booking.totalCents / 100, ExternalReference: payment.paymentId, MpesaReceiptNumber: "RCPT123" } }),
      }),
      {},
    );
    expect(real.status).toBe(200);
    expect((await getBookingRow(booking.reference))?.status).toBe("confirmed");
  });

  it("answers 401 without the booking link and 400 without a payment id", async () => {
    const booking = await newBooking();
    const noToken = await startRoute(
      new NextRequest(`https://x/api/v1/bookings/${booking.reference}/mpesa`, { method: "POST", body: JSON.stringify({ phone: "0712345678" }) }),
      ctx(booking.reference),
    );
    expect(noToken.status).toBe(401);
    const noId = await statusRoute(
      new NextRequest(`https://x/api/v1/bookings/${booking.reference}/mpesa`, { headers: { "x-access-token": String(booking.accessToken) } }),
      ctx(booking.reference),
    );
    expect(noId.status).toBe(400);
  });
});

describe("test prompt from the settings page", () => {
  const typed = { username: "apiuser", password: "apipass", accountId: "63", channelId: "8949" };

  it("sends a small real prompt with the callback address, and reports FinoQ's answer", async () => {
    calls.length = 0;
    const result = await sendTestPrompt({ ...typed, phone: "+254712345678", amount: 10, includeCallback: true }, ORIGIN);
    expect(result).toMatchObject({ accepted: true, httpStatus: 201, reference: "REF-1" });
    const sent = calls.find((call) => call.url === "/api/v2/payments");
    expect(sent?.body).toMatchObject({ amount: 10, phone_number: "0712345678", provider: "m-pesa", channel_id: 8949, account_id: 63 });
    expect(String(sent?.body?.callback_url)).toContain("/api/v1/finoq/callback?p=");
    // The token is shortened in what the admin sees, but it really was sent.
    expect(String(result.requestSent.callback_url)).toMatch(/&t=…$/);
    expect(JSON.stringify(result)).not.toContain("apipass");
  });

  it("can send without the callback address", async () => {
    calls.length = 0;
    await sendTestPrompt({ ...typed, phone: "0712345678", amount: 10, includeCallback: false }, ORIGIN);
    expect(calls.find((call) => call.url === "/api/v2/payments")?.body).not.toHaveProperty("callback_url");
  });

  it("shows FinoQ's refusal word for word, so the cause can be found", async () => {
    finoq.rejectCallback = true;
    const withCallback = await sendTestPrompt({ ...typed, phone: "0712345678", amount: 10, includeCallback: true }, ORIGIN);
    expect(withCallback).toMatchObject({ accepted: false, httpStatus: 403, reference: null });
    expect(withCallback.message).toContain("You are not permitted to perform request");
    expect(withCallback.answer).toMatchObject({ error_code: "forbidden" });

    const without = await sendTestPrompt({ ...typed, phone: "0712345678", amount: 10, includeCallback: false }, ORIGIN);
    expect(without.accepted).toBe(true);
  });

  it("validates the phone and amount and needs credentials", async () => {
    await expect(sendTestPrompt({ ...typed, phone: "123", amount: 10 }, ORIGIN)).rejects.toMatchObject({ status: 400 });
    await expect(sendTestPrompt({ ...typed, phone: "0712345678", amount: 0 }, ORIGIN)).rejects.toMatchObject({ status: 400 });
    await expect(sendTestPrompt({ ...typed, phone: "0712345678", amount: 100000 }, ORIGIN)).rejects.toMatchObject({ status: 400 });
    await savePaymentSettings({ method: "whatsapp", clearFinoq: true });
    await expect(sendTestPrompt({ phone: "0712345678", amount: 10 }, ORIGIN)).rejects.toMatchObject({ status: 400 });
  });

  it("reports what each of FinoQ's lookups says about the test payment", async () => {
    finoq.globalStatus = { ResultCode: "-1", ResultDesc: "The transaction is still under processing" };
    finoq.transactions = { transactions: [{ reference: "REF-1", provider_reference: "ULQMN75Q2D", amount: 10, status: "success" }] };
    const status = await checkTestPrompt({ ...typed, reference: "REF-1" });
    expect(status).toMatchObject({ verdict: "SUCCESS", receipt: "ULQMN75Q2D" });
    expect(status.sources.map((source) => source.outcome)).toEqual(["PENDING", "HTTP 404", "SUCCESS"]);
    await expect(checkTestPrompt({ ...typed })).rejects.toMatchObject({ status: 400 });
  });
});

describe("callback address switch for real bookings", () => {
  it("leaves the callback address out when the admin turns it off, and the booking still confirms by checking FinoQ", async () => {
    await savePaymentSettings({ ...creds, method: "finoq", useCallback: false });
    expect((await getPaymentSettingsView()).finoq.useCallback).toBe(false);
    const booking = await newBooking();
    calls.length = 0;
    const { paymentId } = await startFor(booking);
    expect(calls.find((call) => call.url === "/api/v2/payments")?.body).not.toHaveProperty("callback_url");

    finoq.globalStatus = { ResultCode: "0", ResultDesc: "The service request is processed successfully." };
    const status = await getMpesaPaymentStatus({ reference: booking.reference, userId: null, accessToken: booking.accessToken ?? null, paymentId });
    expect(status).toMatchObject({ status: "succeeded", bookingStatus: "confirmed" });
  });

  it("works with a callback FinoQ refuses once the switch is off, and fails clearly while it is on", async () => {
    finoq.rejectCallback = true;
    await savePaymentSettings({ useCallback: true });
    await expect(startFor(await newBooking())).rejects.toMatchObject({ code: "payment_gateway_error" });
    expect((await getPaymentSettingsView()).finoq.lastError?.message).toContain("HTTP 403");

    await savePaymentSettings({ useCallback: false });
    await expect(startFor(await newBooking())).resolves.toMatchObject({ status: "pending" });
    await savePaymentSettings({ useCallback: true });
  });
});

describe("a wrong Account ID", () => {
  const wrong = { username: "apiuser", password: "apipass", accountId: "8949", channelId: "8949" };

  it("is caught by Test connection and blocks switching to FinoQ", async () => {
    const result = await testPaymentSettings(wrong);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("will not let this API key use Account ID 8949");
    expect(result.message).toContain("same number as your Channel ID");
    await expect(savePaymentSettings({ ...wrong, method: "finoq" })).rejects.toMatchObject({ status: 400 });
  });

  it("is explained when a test prompt is refused with role_forbidden", async () => {
    const result = await sendTestPrompt({ ...wrong, phone: "0712345678", amount: 10 }, ORIGIN);
    expect(result).toMatchObject({ accepted: false, httpStatus: 403 });
    expect(result.message).toContain("no permission to take payments");
    expect(result.message).toContain("same number as the Channel ID");
    expect(result.answer).toMatchObject({ error_code: "role_forbidden" });
  });

  it("passes with the real Account ID", async () => {
    expect((await testPaymentSettings({ ...wrong, accountId: "63" })).ok).toBe(true);
  });
});
