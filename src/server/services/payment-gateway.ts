import { all, isoFromNow, newId, nowIso, one, run, transaction } from "../db";
import { ApiError, badRequest, conflict, notFound, tooManyRequests } from "../http";
import { getBooking, getBookingRow } from "./bookings";
import {
  decryptSecret,
  deleteSettings,
  encryptSecret,
  getSettings,
  setSetting,
  signValue,
  verifySignedValue,
} from "./secure-settings";

/**
 * How customers pay is an administrator's choice, made in the dashboard (not in environment
 * variables): either the WhatsApp redirect, or an M-Pesa STK push through FinoQ.
 */
export type PaymentMethod = "whatsapp" | "finoq";

const FINOQ_BASE_URL = (process.env.FINOQ_BASE_URL || "https://api.finoq.africa").replace(/\/$/, "");
const REQUEST_TIMEOUT_MS = 20_000;
const STK_COOLDOWN_MS = 45_000;
const MAX_ATTEMPTS_PER_BOOKING = 6;
/** Keeps seats held while the customer is looking at their phone. */
const MIN_HOLD_AFTER_PROMPT_MS = 10 * 60 * 1000;

const KEY = {
  method: "payment_method",
  whatsapp: "payment_whatsapp_number",
  username: "finoq_username",
  password: "finoq_password",
  secret: "finoq_secret",
  accountId: "finoq_account_id",
  channelId: "finoq_channel_id",
  authPair: "finoq_auth_pair",
  testedAt: "finoq_tested_at",
  lastError: "finoq_last_error",
  useCallback: "finoq_use_callback",
} as const;

type AuthPair = "password" | "secret";

export type FinoqCredentials = {
  username: string;
  password: string;
  secret: string;
  accountId: string;
  channelId: string;
};

type StoredFinoq = { creds: FinoqCredentials; authPair: AuthPair | null; unreadable: boolean; testedAt: string | null };

// ----------------------------------------------------------------------------- reading settings

function digits(value: string | undefined | null): string {
  return (value ?? "").replace(/\D/g, "");
}

async function readFinoq(): Promise<StoredFinoq> {
  const raw = await getSettings([KEY.username, KEY.password, KEY.secret, KEY.accountId, KEY.channelId, KEY.authPair, KEY.testedAt]);
  let unreadable = false;
  const secretValue = (key: string) => {
    const stored = raw[key];
    if (!stored) return "";
    const plain = decryptSecret(stored);
    if (plain === null) unreadable = true;
    return plain ?? "";
  };
  return {
    creds: {
      username: secretValue(KEY.username),
      password: secretValue(KEY.password),
      secret: secretValue(KEY.secret),
      accountId: raw[KEY.accountId] ?? "",
      channelId: raw[KEY.channelId] ?? "",
    },
    authPair: raw[KEY.authPair] === "secret" ? "secret" : raw[KEY.authPair] === "password" ? "password" : null,
    unreadable,
    testedAt: raw[KEY.testedAt] || null,
  };
}

function finoqConfigured(creds: FinoqCredentials): boolean {
  return Boolean(creds.username && (creds.password || creds.secret) && creds.accountId && creds.channelId);
}

function basicHeader(creds: FinoqCredentials, pair: AuthPair | null): string {
  const chosen = pair === "secret" ? creds.secret : pair === "password" ? creds.password : creds.password || creds.secret;
  return "Basic " + Buffer.from(`${creds.username}:${chosen}`).toString("base64");
}

export type PublicPaymentConfig = { method: PaymentMethod; whatsappNumber: string };

/** What the customer-facing booking page needs: which way to pay, and the WhatsApp number. */
export async function getPaymentConfig(): Promise<PublicPaymentConfig> {
  const raw = await getSettings([KEY.method, KEY.whatsapp]);
  const finoq = await readFinoq();
  const method: PaymentMethod = raw[KEY.method] === "finoq" && finoqConfigured(finoq.creds) ? "finoq" : "whatsapp";
  const whatsappNumber = digits(raw[KEY.whatsapp]) || digits(process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER);
  return { method, whatsappNumber };
}

export type PaymentSettingsView = {
  method: PaymentMethod;
  whatsappNumber: string;
  /** The number used when none is saved here (from the environment), shown as a hint only. */
  whatsappFallback: string;
  finoq: {
    configured: boolean;
    usernameHint: string | null;
    hasPassword: boolean;
    hasSecret: boolean;
    accountId: string;
    channelId: string;
    authPair: AuthPair | null;
    lastTestedAt: string | null;
    /** True when saved credentials cannot be decrypted (the server's secret changed). */
    unreadable: boolean;
    /** The last time FinoQ refused to start a payment, with its own explanation (for the admin). */
    lastError: { at: string; message: string } | null;
    /** Whether payments carry a callback address for FinoQ to report back to (default yes). */
    useCallback: boolean;
  };
};

function hint(username: string): string | null {
  if (!username) return null;
  return username.length <= 4 ? "••••" : `${username.slice(0, 2)}••••${username.slice(-2)}`;
}

/** Never contains a password or secret: only whether one is saved. */
export async function getPaymentSettingsView(): Promise<PaymentSettingsView> {
  const raw = await getSettings([KEY.method, KEY.whatsapp, KEY.lastError, KEY.useCallback]);
  const finoq = await readFinoq();
  let lastError: { at: string; message: string } | null = null;
  try {
    const parsed = raw[KEY.lastError] ? JSON.parse(raw[KEY.lastError]) : null;
    if (parsed && typeof parsed.at === "string" && typeof parsed.message === "string") lastError = parsed;
  } catch {
    // Ignore an unreadable note.
  }
  return {
    method: raw[KEY.method] === "finoq" ? "finoq" : "whatsapp",
    whatsappNumber: digits(raw[KEY.whatsapp]),
    whatsappFallback: digits(process.env.NEXT_PUBLIC_PAYMENT_WHATSAPP_NUMBER),
    finoq: {
      configured: finoqConfigured(finoq.creds),
      usernameHint: hint(finoq.creds.username),
      hasPassword: Boolean(finoq.creds.password),
      hasSecret: Boolean(finoq.creds.secret),
      accountId: finoq.creds.accountId,
      channelId: finoq.creds.channelId,
      authPair: finoq.authPair,
      lastTestedAt: finoq.testedAt,
      unreadable: finoq.unreadable,
      lastError,
      useCallback: raw[KEY.useCallback] !== "false",
    },
  };
}

// ----------------------------------------------------------------------------- talking to FinoQ

type FinoqAnswer = { status: number; data: unknown };

async function finoqCall(
  creds: FinoqCredentials,
  pair: AuthPair | null,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<FinoqAnswer> {
  const response = await fetch(`${FINOQ_BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: basicHeader(creds, pair),
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });
  const text = await response.text();
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // Not JSON; keep the text.
  }
  return { status: response.status, data };
}

function errorText(data: unknown): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["error_message", "message", "error", "detail"]) {
      if (typeof record[key] === "string" && record[key]) return record[key] as string;
    }
    return JSON.stringify(data).slice(0, 200);
  }
  return String(data ?? "").slice(0, 200);
}

export type FinoqChannel = {
  id: string;
  type: string;
  shortCode: string;
  accountNumber: string;
  active: boolean;
  description: string;
};

export type FinoqTestResult = {
  ok: boolean;
  message: string;
  authPair: AuthPair | null;
  channels: FinoqChannel[];
  /** The account id found on the channels, when the administrator did not enter one. */
  detectedAccountId: string | null;
  channelOk: boolean;
  /** What FinoQ reports for the account (its balance), as it answered, when the account check ran. */
  accountInfo: string | null;
};

/** Logs in with the given credentials and checks the channel. Nothing is saved. */
export async function testFinoq(creds: FinoqCredentials): Promise<FinoqTestResult> {
  const result: FinoqTestResult = {
    ok: false,
    message: "",
    authPair: null,
    channels: [],
    detectedAccountId: null,
    channelOk: false,
    accountInfo: null,
  };
  if (!creds.username || !(creds.password || creds.secret)) {
    result.message = "Enter the API username and password first.";
    return result;
  }

  const pairs: AuthPair[] = [];
  if (creds.password) pairs.push("password");
  if (creds.secret) pairs.push("secret");

  let answer: FinoqAnswer | null = null;
  for (const pair of pairs) {
    try {
      answer = await finoqCall(creds, pair, "GET", "/api/v2/payment_channels");
    } catch {
      result.message = "Could not reach FinoQ. Check your internet connection and try again.";
      return result;
    }
    if (answer.status === 401 || answer.status === 403) continue;
    result.authPair = pair;
    break;
  }
  if (!answer || result.authPair === null) {
    result.message = "FinoQ rejected these credentials. Check the API username and password (or secret).";
    return result;
  }
  if (answer.status !== 200 || typeof answer.data !== "object" || answer.data === null) {
    result.message = `FinoQ answered with an error (HTTP ${answer.status}): ${errorText(answer.data)}`;
    return result;
  }

  const rawChannels = ((answer.data as Record<string, unknown>).payment_channels ?? []) as Record<string, unknown>[];
  result.channels = rawChannels.map((channel) => ({
    id: String(channel.id ?? ""),
    type: String(channel.channel_type ?? ""),
    shortCode: String(channel.short_code ?? "").trim(),
    accountNumber: String(channel.account_number ?? "").trim(),
    active: Boolean(channel.is_active),
    description: String(channel.description ?? ""),
  }));
  const accountIds = [...new Set(rawChannels.map((channel) => String(channel.account_id ?? "")).filter((id) => /^\d+$/.test(id)))];
  if (accountIds.length === 1) result.detectedAccountId = accountIds[0];

  const accountId = creds.accountId || result.detectedAccountId || "";
  const channel = result.channels.find((item) => item.id === creds.channelId);
  result.channelOk = Boolean(channel?.active);

  // Does FinoQ let this API key act for this account at all? (A wrong Account ID shows up here, with
  // the same "role_forbidden" refusal that a payment would get.)
  let accountRefusal: string | null = null;
  if (accountId) {
    try {
      const check = await finoqCall(creds, result.authPair, "GET", `/api/global/accounts/${encodeURIComponent(accountId)}/balance`);
      if (check.status === 200) result.accountInfo = JSON.stringify(check.data).slice(0, 200);
      if (check.status === 401 || check.status === 403 || check.status === 404) {
        accountRefusal =
          `FinoQ will not let this API key use Account ID ${accountId} (${errorText(check.data)}). ` +
          "Use the number from the Account column next to your API key in FinoQ" +
          (accountId === creds.channelId ? ". It is the same number as your Channel ID, which is almost certainly a mistake." : ".");
      }
    } catch {
      // Could not check; the payment itself will tell.
    }
  }

  if (accountRefusal) {
    result.message = accountRefusal;
  } else if (!creds.channelId) {
    result.message = "Logged in. Choose which channel customers should pay into.";
  } else if (!channel) {
    result.message = `Logged in, but channel ${creds.channelId} is not on this account. Pick one from the list.`;
  } else if (!channel.active) {
    result.message = `Channel ${creds.channelId} exists but is not active. Activate it in the FinoQ dashboard.`;
  } else if (!accountId) {
    result.message = "Logged in, but the Account ID is missing. Enter it (it is shown next to your API key in FinoQ).";
  } else {
    result.ok = true;
    result.message = `Connected. Channel ${creds.channelId} (${channel.type} ${channel.shortCode}) is active.`;
  }
  return result;
}

// ----------------------------------------------------------------------------- saving settings

function optionalText(input: Record<string, unknown>, field: string, max: number): string | undefined {
  const value = input[field];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw badRequest(`"${field}" must be text.`, { field });
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  if (trimmed.length > max) throw badRequest(`"${field}" is too long.`, { field });
  return trimmed;
}

function optionalId(input: Record<string, unknown>, field: string): string | undefined {
  const value = optionalText(input, field, 20);
  if (value === undefined) return undefined;
  if (!/^\d{1,15}$/.test(value)) throw badRequest(`"${field}" must be a number.`, { field });
  return value;
}

export async function savePaymentSettings(input: Record<string, unknown>): Promise<PaymentSettingsView> {
  const current = await getPaymentSettingsView();
  const stored = await readFinoq();

  let method: PaymentMethod = current.method;
  if (input.method !== undefined) {
    if (input.method !== "whatsapp" && input.method !== "finoq") {
      throw badRequest('"method" must be "whatsapp" or "finoq".', { field: "method" });
    }
    method = input.method;
  }

  let whatsappNumber = current.whatsappNumber;
  if (input.whatsappNumber !== undefined) {
    if (typeof input.whatsappNumber !== "string") throw badRequest('"whatsappNumber" must be text.', { field: "whatsappNumber" });
    const cleaned = digits(input.whatsappNumber);
    if (cleaned !== "" && !/^\d{8,15}$/.test(cleaned)) {
      throw badRequest("Enter the WhatsApp number with country code, for example 254712345678.", { field: "whatsappNumber" });
    }
    whatsappNumber = cleaned;
  }

  const clearFinoq = input.clearFinoq === true;
  const merged: FinoqCredentials = clearFinoq
    ? { username: "", password: "", secret: "", accountId: "", channelId: "" }
    : {
        username: optionalText(input, "username", 200) ?? stored.creds.username,
        password: optionalText(input, "password", 300) ?? stored.creds.password,
        secret: optionalText(input, "secret", 300) ?? stored.creds.secret,
        accountId: optionalId(input, "accountId") ?? stored.creds.accountId,
        channelId: optionalId(input, "channelId") ?? stored.creds.channelId,
      };
  if (clearFinoq && method === "finoq") method = "whatsapp";

  let authPair: AuthPair | null = stored.authPair;
  let testedAt: string | null = stored.testedAt;
  const credentialsChanged = JSON.stringify(merged) !== JSON.stringify(stored.creds);

  if (method === "finoq") {
    if (!merged.username || !(merged.password || merged.secret) || !merged.channelId) {
      throw badRequest("Enter the FinoQ username, password and channel ID before switching to FinoQ.", { field: "method" });
    }
    // Never switch customers onto a gateway that does not work: prove it now.
    const test = await testFinoq(merged);
    if (!merged.accountId && test.detectedAccountId) merged.accountId = test.detectedAccountId;
    if (!test.ok) throw badRequest(`FinoQ is not ready: ${test.message}`, { field: "method" });
    authPair = test.authPair;
    testedAt = nowIso();
  } else if (credentialsChanged) {
    authPair = null;
    testedAt = null;
  }

  if (input.useCallback !== undefined) {
    if (typeof input.useCallback !== "boolean") throw badRequest('"useCallback" must be true or false.', { field: "useCallback" });
    await setSetting(KEY.useCallback, input.useCallback ? "true" : "false");
  }
  await setSetting(KEY.method, method);
  await setSetting(KEY.whatsapp, whatsappNumber);
  if (clearFinoq) {
    await deleteSettings([KEY.username, KEY.password, KEY.secret, KEY.accountId, KEY.channelId, KEY.authPair, KEY.testedAt]);
  } else {
    if (merged.username) await setSetting(KEY.username, encryptSecret(merged.username));
    if (merged.password) await setSetting(KEY.password, encryptSecret(merged.password));
    if (merged.secret) await setSetting(KEY.secret, encryptSecret(merged.secret));
    if (merged.accountId) await setSetting(KEY.accountId, merged.accountId);
    if (merged.channelId) await setSetting(KEY.channelId, merged.channelId);
    if (authPair) await setSetting(KEY.authPair, authPair);
    else await deleteSettings([KEY.authPair]);
    if (testedAt) await setSetting(KEY.testedAt, testedAt);
    else await deleteSettings([KEY.testedAt]);
  }
  return await getPaymentSettingsView();
}

/** Tests the typed-in values, falling back to the saved ones for anything left blank. */
async function typedOrSavedCredentials(input: Record<string, unknown>): Promise<{ creds: FinoqCredentials; pair: AuthPair | null }> {
  const stored = await readFinoq();
  const creds: FinoqCredentials = {
    username: optionalText(input, "username", 200) ?? stored.creds.username,
    password: optionalText(input, "password", 300) ?? stored.creds.password,
    secret: optionalText(input, "secret", 300) ?? stored.creds.secret,
    accountId: optionalId(input, "accountId") ?? stored.creds.accountId,
    channelId: optionalId(input, "channelId") ?? stored.creds.channelId,
  };
  return { creds, pair: JSON.stringify(creds) === JSON.stringify(stored.creds) ? stored.authPair : null };
}

export async function testPaymentSettings(input: Record<string, unknown>): Promise<FinoqTestResult> {
  return await testFinoq((await typedOrSavedCredentials(input)).creds);
}

export type TestPromptResult = {
  accepted: boolean;
  httpStatus: number | null;
  message: string;
  reference: string | null;
  /** Exactly what was sent to FinoQ (the signed token in the callback address is shortened). */
  requestSent: Record<string, unknown>;
  /** FinoQ's own answer, unedited. */
  answer: unknown;
};

/**
 * Sends a real M-Pesa prompt for a small amount, with no booking involved, and reports exactly what
 * FinoQ answered. Lets an administrator find out what FinoQ accepts before customers pay.
 */
export async function sendTestPrompt(input: Record<string, unknown>, origin: string): Promise<TestPromptResult> {
  const phone = normaliseKenyanPhone(input.phone);
  const amount = Number(input.amount);
  if (!Number.isInteger(amount) || amount < 1 || amount > 500) {
    throw badRequest("Enter a test amount between KES 1 and KES 500.", { field: "amount" });
  }
  const { creds, pair } = await typedOrSavedCredentials(input);
  if (!creds.username || !(creds.password || creds.secret) || !creds.channelId || !creds.accountId) {
    throw badRequest("Enter the username, password, account ID and channel ID first (Test connection fills in the rest).");
  }
  const settings = await getSettings([KEY.useCallback]);
  const includeCallback = typeof input.includeCallback === "boolean" ? input.includeCallback : settings[KEY.useCallback] !== "false";

  const externalReference = newId();
  const body: Record<string, unknown> = {
    amount,
    phone_number: phone,
    provider: "m-pesa",
    channel_id: Number(creds.channelId),
    account_id: Number(creds.accountId),
    external_reference: externalReference,
  };
  if (includeCallback) body.callback_url = callbackUrlFor(origin, externalReference);
  const requestSent = {
    ...body,
    ...(includeCallback ? { callback_url: String(body.callback_url).replace(/&t=[0-9a-f]{64}/, "&t=…") } : {}),
  };

  let answer: FinoqAnswer | null = null;
  const pairs: (AuthPair | null)[] = pair ? [pair] : creds.password && creds.secret ? ["password", "secret"] : [null];
  try {
    for (const candidate of pairs) {
      answer = await finoqCall(creds, candidate, "POST", "/api/v2/payments", body);
      if (answer.status !== 401) break;
    }
  } catch {
    return { accepted: false, httpStatus: null, message: "Could not reach FinoQ.", reference: null, requestSent, answer: null };
  }
  const data = (answer?.data ?? {}) as Record<string, unknown>;
  const reference = typeof data.reference === "string" ? data.reference : null;
  const accepted = Boolean(answer && (answer.status === 200 || answer.status === 201) && data.success !== false && reference);
  console.error(`[finoq] test prompt ${accepted ? "accepted" : "refused"} (HTTP ${answer?.status}): ${errorText(answer?.data)}`);
  return {
    accepted,
    httpStatus: answer?.status ?? null,
    message: accepted
      ? "FinoQ accepted the request. Check the phone."
      : `FinoQ refused it: ${errorText(answer?.data)}${gatewayHint(answer?.data, amount, creds)}`,
    reference,
    requestSent,
    answer: answer?.data ?? null,
  };
}

/** A plain-language pointer for the administrator, added to FinoQ's own words. */
function gatewayHint(data: unknown, amount: number, creds: FinoqCredentials): string {
  const code = data && typeof data === "object" ? String((data as Record<string, unknown>).error_code ?? "") : "";
  const text = errorText(data).toLowerCase();
  if (code === "role_forbidden") {
    return (
      " — This API key has no permission to take payments for the Account ID used" +
      (creds.accountId === creds.channelId ? " (the Account ID is the same number as the Channel ID, which is almost certainly wrong)" : "") +
      ". Check the Account ID first; if it is right, ask FinoQ to allow this key to collect payments."
    );
  }
  if (/cater for cost/.test(text) && amount < 100) {
    return ` — KES ${amount} is too small to cover FinoQ's fee. Try a higher amount.`;
  }
  if (/insufficient|balance|wallet|cost/.test(text)) {
    return (
      " — FinoQ may be unable to take its transaction fee: check the balance of your FinoQ account (wallet) in the" +
      " FinoQ dashboard and top it up. Test connection shows the balance FinoQ reports."
    );
  }
  return "";
}

export type TestPromptStatus = {
  verdict: Verdict;
  receipt: string | null;
  sources: { label: string; outcome: string }[];
};

/** Where a test prompt stands, with what each of FinoQ's lookups said. */
export async function checkTestPrompt(input: Record<string, unknown>): Promise<TestPromptStatus> {
  const reference = optionalText(input, "reference", 100);
  if (!reference) throw badRequest('"reference" is required.', { field: "reference" });
  const { creds, pair } = await typedOrSavedCredentials(input);
  const { verdict, payload, notes } = await lookUpOutcome({ creds, pair }, reference);
  return { verdict, receipt: verdict === "SUCCESS" ? readReceipt(payload) : null, sources: notes };
}

// ----------------------------------------------------------------------------- reading FinoQ answers

const SUCCESS_WORDS = new Set(["SUCCESS", "SUCCESSFUL", "SUCCEEDED", "COMPLETED", "COMPLETE", "PAID", "SETTLED"]);
const FAILED_WORDS = new Set(["FAILED", "FAILURE", "CANCELLED", "CANCELED", "REJECTED", "DECLINED", "EXPIRED", "TIMEOUT", "REVERSED"]);
const PENDING_WORDS = new Set(["QUEUED", "PENDING", "PROCESSING", "INITIATED", "SUBMITTED", "IN_PROGRESS", "ACCEPTED"]);

type Verdict = "SUCCESS" | "FAILED" | "PENDING" | "UNKNOWN";

function walk(node: unknown, visit: (key: string, value: unknown) => void, depth = 0): void {
  if (depth > 5 || node === null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node.slice(0, 200)) walk(item, visit, depth + 1);
    return;
  }
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    visit(key.toLowerCase(), value);
    walk(value, visit, depth + 1);
  }
}

function findValue(node: unknown, names: string[]): string | number | null {
  let found: string | number | null = null;
  walk(node, (key, value) => {
    if (found === null && names.includes(key) && (typeof value === "string" || typeof value === "number") && value !== "") {
      found = value;
    }
  });
  return found;
}

/** SUCCESS / FAILED / PENDING from any of the shapes FinoQ and Safaricom answer with. */
export function classifyOutcome(payload: unknown): Verdict {
  const words: string[] = [];
  walk(payload, (key, value) => {
    if (["status", "state", "transaction_status", "payment_status"].includes(key) && typeof value === "string") {
      words.push(value.trim().toUpperCase().replace(/\s+/g, "_"));
    }
  });
  if (words.some((word) => SUCCESS_WORDS.has(word))) return "SUCCESS";
  if (words.some((word) => FAILED_WORDS.has(word))) return "FAILED";
  if (words.some((word) => PENDING_WORDS.has(word))) return "PENDING";

  // Safaricom-style: {"ResultCode": "0"}; "-1" means "still under processing".
  const code = findValue(payload, ["resultcode", "result_code"]);
  const description = String(findValue(payload, ["resultdesc", "result_desc"]) ?? "").toLowerCase();
  if (code !== null) {
    const text = String(code).trim();
    if (text === "0") return "SUCCESS";
    if (text === "-1" || text === "500.001.1001" || description.includes("processing") || description.includes("pending")) {
      return "PENDING";
    }
    return "FAILED";
  }
  return "UNKNOWN";
}

function readReceipt(payload: unknown): string | null {
  const value = findValue(payload, ["mpesareceiptnumber", "mpesa_receipt", "mpesa_reference", "provider_reference", "third_party_reference", "receipt"]);
  return value === null ? null : String(value);
}

function readAmount(payload: unknown): number | null {
  const value = findValue(payload, ["amount"]);
  const number = value === null ? NaN : Number(value);
  return Number.isFinite(number) ? number : null;
}

function readExternalReference(payload: unknown): string | null {
  const value = findValue(payload, ["external_reference", "externalreference", "user_reference"]);
  return value === null ? null : String(value);
}

function readFailureReason(payload: unknown): string {
  const text = findValue(payload, ["resultdesc", "result_desc", "failure_reason", "error_message", "message"]);
  return text === null ? "The payment was not completed." : String(text).slice(0, 200);
}

function findRecord(node: unknown, reference: string, depth = 0): Record<string, unknown> | null {
  if (depth > 5 || node === null || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node.slice(0, 200)) {
      const hit = findRecord(item, reference, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  const record = node as Record<string, unknown>;
  if (Object.values(record).some((value) => value === reference)) return record;
  for (const value of Object.values(record)) {
    const hit = findRecord(value, reference, depth + 1);
    if (hit) return hit;
  }
  return null;
}

// ----------------------------------------------------------------------------- payments

type PaymentRow = {
  id: string;
  booking_id: string;
  provider: string;
  status: "pending" | "succeeded" | "failed" | "refunded";
  amount_cents: number;
  currency: string;
  phone: string | null;
  provider_ref: string | null;
  failure_reason: string | null;
  created_at: string;
  completed_at: string | null;
};

export type MpesaPaymentStatus = {
  paymentId: string;
  status: "pending" | "succeeded" | "failed";
  failureReason: string | null;
  bookingStatus: string;
};

export function normaliseKenyanPhone(raw: unknown): string {
  const text = typeof raw === "string" ? raw.replace(/[\s\-()]/g, "") : "";
  const match = /^(?:\+?254|0)([17]\d{8})$/.exec(text);
  if (!match) throw badRequest("Enter a valid Safaricom number, for example 0712345678.", { field: "phone" });
  return `0${match[1]}`;
}

export function callbackUrlFor(origin: string, paymentId: string): string {
  const token = signValue(`finoq-callback:${paymentId}`);
  return `${origin.replace(/\/$/, "")}/api/v1/finoq/callback?p=${encodeURIComponent(paymentId)}&t=${token}`;
}

async function activeFinoq(): Promise<{ creds: FinoqCredentials; pair: AuthPair | null; useCallback: boolean } | null> {
  const raw = await getSettings([KEY.method, KEY.useCallback]);
  if (raw[KEY.method] !== "finoq") return null;
  const stored = await readFinoq();
  if (!finoqConfigured(stored.creds)) return null;
  return { creds: stored.creds, pair: stored.authPair, useCallback: raw[KEY.useCallback] !== "false" };
}

/** Sends the M-Pesa prompt to the customer's phone and records a pending payment. */
export async function startMpesaPayment(input: {
  reference: string;
  userId: string | null;
  accessToken: string | null;
  phone: unknown;
  origin: string;
}): Promise<{ paymentId: string; status: "pending" }> {
  // Same access rules as viewing the booking: signed-in owner, or guest with the secret link.
  await getBooking(input.reference, input.userId, input.accessToken);
  const booking = await getBookingRow(input.reference);
  if (!booking) throw notFound("Booking not found.");

  const gateway = await activeFinoq();
  if (!gateway) throw conflict("mpesa_unavailable", "M-Pesa payment is not available right now.");
  if (booking.status !== "pending") {
    throw conflict("booking_not_payable", `This booking is ${booking.status}, so it cannot be paid.`);
  }
  const phone = normaliseKenyanPhone(input.phone);
  const amount = Math.round(booking.total_cents / 100);
  if (amount < 1) throw conflict("nothing_to_pay", "There is nothing to pay on this booking.");

  const previous = await all<PaymentRow>(
    "SELECT * FROM payments WHERE booking_id = ? AND provider = 'mpesa' ORDER BY created_at DESC",
    booking.id,
  );
  if (previous.length >= MAX_ATTEMPTS_PER_BOOKING) {
    throw tooManyRequests("Too many payment attempts for this booking. Please contact us.");
  }
  const lastPending = previous.find((payment) => payment.status === "pending");
  if (lastPending && Date.now() - Date.parse(lastPending.created_at) < STK_COOLDOWN_MS) {
    throw tooManyRequests("A payment prompt was just sent. Check your phone, or wait a moment before trying again.");
  }

  const paymentId = newId();
  const now = nowIso();
  await transaction(async () => {
    // Earlier prompts that were never answered no longer block a retry (a late success still counts).
    await run(
      "UPDATE payments SET status = 'failed', failure_reason = 'No response to the M-Pesa prompt.', completed_at = ? WHERE booking_id = ? AND provider = 'mpesa' AND status = 'pending'",
      now,
      booking.id,
    );
    // Keep the seats while the customer enters their PIN.
    const minimumExpiry = isoFromNow(MIN_HOLD_AFTER_PROMPT_MS);
    await run(
      "UPDATE bookings SET expires_at = ?, updated_at = ? WHERE id = ? AND status = 'pending' AND (expires_at IS NULL OR expires_at < ?)",
      minimumExpiry,
      now,
      booking.id,
      minimumExpiry,
    );
    await run(
      `INSERT INTO payments (id, booking_id, provider, status, amount_cents, currency, phone, provider_ref, failure_reason, created_at, completed_at)
       VALUES (?, ?, 'mpesa', 'pending', ?, ?, ?, NULL, NULL, ?, NULL)`,
      paymentId,
      booking.id,
      amount * 100,
      booking.currency,
      phone,
      now,
    );
  });

  const fail = async (reason: string, status: number, message: string): Promise<never> => {
    // The customer gets a plain sentence; the administrator (and the server log) gets FinoQ's own words.
    console.error(`[finoq] could not start payment ${paymentId}: ${reason}`);
    try {
      await setSetting(KEY.lastError, JSON.stringify({ at: nowIso(), message: reason.slice(0, 400) }));
    } catch {
      // Never let bookkeeping hide the real error from the customer.
    }
    await run(
      "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE id = ? AND status = 'pending'",
      reason.slice(0, 300),
      nowIso(),
      paymentId,
    );
    throw new ApiError(status, "payment_gateway_error", message);
  };

  let answer: FinoqAnswer;
  try {
    answer = await finoqCall(gateway.creds, gateway.pair, "POST", "/api/v2/payments", {
      amount,
      phone_number: phone,
      provider: "m-pesa",
      channel_id: Number(gateway.creds.channelId),
      account_id: Number(gateway.creds.accountId),
      external_reference: paymentId,
      ...(gateway.useCallback ? { callback_url: callbackUrlFor(input.origin, paymentId) } : {}),
    });
  } catch {
    return await fail("Could not reach the payment gateway.", 502, "We could not reach M-Pesa. Please try again in a moment.");
  }

  const data = (answer.data ?? {}) as Record<string, unknown>;
  if (answer.status !== 200 && answer.status !== 201) {
    const text = errorText(answer.data);
    const hint = gatewayHint(answer.data, amount, gateway.creds);
    // Only call an amount "too small" when it really is small; the same words are used for other problems.
    if (amount < 100 && /cater for cost|too small|minimum/i.test(text)) {
      return await fail(`FinoQ HTTP ${answer.status}: ${text}${hint}`, 409, "This amount is too small to pay by M-Pesa.");
    }
    return await fail(
      `FinoQ HTTP ${answer.status}: ${text}${hint}`,
      answer.status >= 500 ? 502 : 409,
      "We could not start the M-Pesa prompt. Please try again, or contact us if it keeps happening.",
    );
  }
  const reference = typeof data.reference === "string" ? data.reference : null;
  if (data.success === false || !reference) {
    return await fail(`FinoQ answered without a reference: ${errorText(answer.data)}`, 502, "We could not start the M-Pesa prompt. Please try again.");
  }

  await run("UPDATE payments SET provider_ref = ? WHERE id = ?", reference, paymentId);
  await deleteSettings([KEY.lastError]);
  return { paymentId, status: "pending" };
}

const lastRemoteCheck = new Map<string, number>();

async function loadPayment(paymentId: string): Promise<PaymentRow | undefined> {
  return await one<PaymentRow>("SELECT * FROM payments WHERE id = ?", paymentId);
}

/** Marks a payment paid or failed, and confirms the booking when it is paid. Safe to call twice. */
export async function settlePayment(
  paymentId: string,
  outcome: { paid: true; receipt: string | null } | { paid: false; reason: string },
): Promise<PaymentRow | undefined> {
  await transaction(async () => {
    const payment = await one<PaymentRow>("SELECT * FROM payments WHERE id = ? FOR UPDATE", paymentId);
    if (!payment || payment.status === "succeeded" || payment.status === "refunded") return;
    const now = nowIso();

    if (!outcome.paid) {
      if (payment.status === "pending") {
        await run(
          "UPDATE payments SET status = 'failed', failure_reason = ?, completed_at = ? WHERE id = ?",
          outcome.reason.slice(0, 300),
          now,
          paymentId,
        );
      }
      return;
    }

    const booking = await one<{ id: string; status: string }>("SELECT id, status FROM bookings WHERE id = ? FOR UPDATE", payment.booking_id);
    let note: string | null = null;
    if (booking && booking.status === "pending") {
      await run(
        "UPDATE bookings SET status = 'confirmed', confirmed_at = ?, confirmed_by = 'mpesa', expires_at = NULL, updated_at = ? WHERE id = ?",
        now,
        now,
        booking.id,
      );
    } else {
      // The money arrived but the seats were already released: flag it for the administrator.
      note = `Paid after the booking was ${booking?.status ?? "removed"}. Refund the customer or re-book them.`;
    }
    await run(
      "UPDATE payments SET status = 'succeeded', provider_ref = COALESCE(?, provider_ref), failure_reason = ?, completed_at = ? WHERE id = ?",
      outcome.receipt,
      note,
      now,
      paymentId,
    );
  });
  return await loadPayment(paymentId);
}

/** Asks FinoQ where the payment stands, using every lookup it offers. */
async function lookUpOutcome(
  gateway: { creds: FinoqCredentials; pair: AuthPair | null },
  reference: string,
): Promise<{ verdict: Verdict; payload: unknown; notes: { label: string; outcome: string }[] }> {
  const labels = ["POST /api/global/transaction-status", "GET /api/v2/transaction-status", "GET /api/v2/transactions"];
  const notes: { label: string; outcome: string }[] = [];
  const attempts: (() => Promise<FinoqAnswer>)[] = [
    () => finoqCall(gateway.creds, gateway.pair, "POST", "/api/global/transaction-status", { request_id: reference }),
    () => finoqCall(gateway.creds, gateway.pair, "GET", `/api/v2/transaction-status?reference=${encodeURIComponent(reference)}`),
    () => finoqCall(gateway.creds, gateway.pair, "GET", "/api/v2/transactions?page=1&per=30"),
  ];
  const rank: Record<Verdict, number> = { SUCCESS: 3, FAILED: 2, PENDING: 1, UNKNOWN: 0 };
  let best: { verdict: Verdict; payload: unknown } = { verdict: "UNKNOWN", payload: null };

  for (let index = 0; index < attempts.length; index += 1) {
    let answer: FinoqAnswer;
    try {
      answer = await attempts[index]();
    } catch {
      notes.push({ label: labels[index], outcome: "could not reach FinoQ" });
      continue;
    }
    if (answer.status !== 200) {
      notes.push({ label: labels[index], outcome: `HTTP ${answer.status}` });
      continue;
    }
    // The transaction list is only useful for the row that is ours.
    const scope = index === 2 ? findRecord(answer.data, reference) : answer.data;
    if (scope === null) {
      notes.push({ label: labels[index], outcome: "reference not in the latest 30 transactions" });
      continue;
    }
    const verdict = classifyOutcome(scope);
    notes.push({ label: labels[index], outcome: verdict });
    // FinoQ's status lookup can lag behind the dashboard, so the best answer from any source wins.
    if (rank[verdict] > rank[best.verdict]) best = { verdict, payload: scope };
    if (verdict === "SUCCESS") break;
  }
  return { ...best, notes };
}

async function applyOutcome(payment: PaymentRow, verdict: Verdict, payload: unknown): Promise<void> {
  if (verdict === "SUCCESS") {
    const paidAmount = readAmount(payload);
    if (paidAmount !== null && Math.round(paidAmount * 100) < payment.amount_cents) {
      await settlePayment(payment.id, {
        paid: false,
        reason: `Amount mismatch: KES ${paidAmount} received but KES ${payment.amount_cents / 100} was due. Check with the customer.`,
      });
      return;
    }
    await settlePayment(payment.id, { paid: true, receipt: readReceipt(payload) });
  } else if (verdict === "FAILED") {
    await settlePayment(payment.id, { paid: false, reason: readFailureReason(payload) });
  }
}

/** Looks the payment up at FinoQ (at most every few seconds) and settles it if it has finished. */
async function reconcilePayment(payment: PaymentRow): Promise<void> {
  if (!payment.provider_ref) return;
  const last = lastRemoteCheck.get(payment.id) ?? 0;
  if (Date.now() - last < 3000) return;
  lastRemoteCheck.set(payment.id, Date.now());
  if (lastRemoteCheck.size > 500) lastRemoteCheck.clear();

  const gateway = await activeFinoq();
  if (!gateway) return;
  const { verdict, payload } = await lookUpOutcome(gateway, payment.provider_ref);
  await applyOutcome(payment, verdict, payload);
}

export async function getMpesaPaymentStatus(input: {
  reference: string;
  userId: string | null;
  accessToken: string | null;
  paymentId: string;
}): Promise<MpesaPaymentStatus> {
  await getBooking(input.reference, input.userId, input.accessToken);
  const booking = await getBookingRow(input.reference);
  let payment = await loadPayment(input.paymentId);
  if (!booking || !payment || payment.booking_id !== booking.id) throw notFound("Payment not found.");

  if (payment.status === "pending") {
    await reconcilePayment(payment);
    payment = (await loadPayment(input.paymentId)) ?? payment;
  }
  const current = await getBookingRow(input.reference);
  return {
    paymentId: payment.id,
    status: payment.status === "refunded" ? "succeeded" : payment.status,
    // The raw gateway message is for administrators; customers get a plain sentence.
    failureReason: payment.status === "failed" ? friendlyFailure(payment.failure_reason) : null,
    bookingStatus: current?.status ?? booking.status,
  };
}

function friendlyFailure(reason: string | null): string {
  const text = (reason ?? "").toLowerCase();
  if (text.includes("cancel")) return "The payment was cancelled on your phone.";
  if (text.includes("pin") || text.includes("2001")) return "The wrong PIN was entered.";
  if (text.includes("insufficient") || text.includes("balance")) return "There was not enough money in your M-Pesa account.";
  if (text.includes("no response") || text.includes("timeout") || text.includes("timed out")) return "The prompt on your phone timed out.";
  return "The payment was not completed.";
}

/** FinoQ calls this when a customer finishes (or abandons) the prompt. */
export async function handleFinoqCallback(paymentId: string, token: string | null, body: unknown): Promise<void> {
  if (!verifySignedValue(`finoq-callback:${paymentId}`, token)) {
    throw new ApiError(403, "forbidden", "Invalid callback.");
  }
  const payment = await loadPayment(paymentId);
  if (!payment) throw notFound("Payment not found.");
  if (payment.status === "succeeded" || payment.status === "refunded") return;

  // A callback that names a different payment is not ours to act on.
  const named = readExternalReference(body);
  if (named !== null && named !== payment.id) return;

  const verdict = classifyOutcome(body);
  if (verdict === "SUCCESS" || verdict === "FAILED") {
    await applyOutcome(payment, verdict, body);
    return;
  }
  // Could not read the callback: ask FinoQ directly instead of guessing.
  lastRemoteCheck.delete(payment.id);
  await reconcilePayment(payment);
}
