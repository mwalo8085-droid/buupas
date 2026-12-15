import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { all, isoFromNow, newId, nowIso, one, run } from "./db";
import { badRequest, forbidden, tooManyRequests, unauthorized } from "./http";

export type UserRow = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
};

export type Channel = "email" | "sms";

export type PublicUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  createdAt: string;
};

export type SessionContext = {
  user: UserRow;
  tokenHash: string;
};

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_PER_WINDOW = 5;
const SESSION_TTL_MS =
  Math.max(1, Number(process.env.SESSION_TTL_DAYS ?? 30) || 30) * 24 * 60 * 60 * 1000;

const isProduction = process.env.NODE_ENV === "production";

/** Validates that required auth configuration is present in production. */
function validateAuthConfig(): void {
  if (!isProduction) return;

  const otpSecret = process.env.OTP_SECRET;
  if (!otpSecret || otpSecret === "buupass-development-otp-secret") {
    throw new Error("OTP_SECRET must be set to a secure value in production.");
  }

  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail || adminEmail === "marcellomaria10733@gmail.com") {
    throw new Error("ADMIN_EMAIL must be set to a non-default value in production.");
  }

  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword || adminPassword === "ChangeMe123!") {
    throw new Error("ADMIN_PASSWORD must be set to a non-default value in production.");
  }
}

function otpSecret(): string {
  validateAuthConfig();
  return process.env.OTP_SECRET ?? "buupass-development-otp-secret";
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashOtp(challengeId: string, code: string): string {
  return createHmac("sha256", otpSecret()).update(`${challengeId}:${code}`).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

/** Normalises an email address or phone number to the stored identifier form. */
export function normalizeIdentifier(raw: string): {
  identifier: string;
  channel: Channel;
  email: string | null;
  phone: string | null;
} {
  const value = raw.trim();
  if (!value) throw badRequest("Enter your mobile number or email address.");

  if (value.includes("@")) {
    const email = value.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw badRequest("Enter a valid email address.", { field: "identifier" });
    }
    return { identifier: email, channel: "email", email, phone: null };
  }

  let phone = value.replace(/[\s()\-.]/g, "");
  if (phone.startsWith("00")) phone = `+${phone.slice(2)}`;
  if (phone.startsWith("0")) phone = `+254${phone.slice(1)}`;
  else if (phone.startsWith("254")) phone = `+${phone}`;
  else if (/^[17]\d{8}$/.test(phone)) phone = `+254${phone}`;

  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw badRequest("Enter a valid mobile number, for example 0712345678.", { field: "identifier" });
  }
  return { identifier: phone, channel: "sms", email: null, phone };
}

export function normalizePhone(raw: string, field = "phone"): string {
  const result = normalizeIdentifier(raw);
  if (result.channel !== "sms") {
    throw badRequest(`"${field}" must be a valid mobile number.`, { field });
  }
  return result.identifier;
}

function maskIdentifier(identifier: string, channel: Channel): string {
  if (channel === "email") {
    const [local, domain] = identifier.split("@");
    const visible = local.slice(0, 1);
    return `${visible}${"*".repeat(Math.max(2, local.length - 1))}@${domain}`;
  }
  return `${identifier.slice(0, 5)}***${identifier.slice(-3)}`;
}

function serializeUser(user: UserRow): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    createdAt: user.created_at,
  };
}

function findOrCreateUser(identifier: {
  channel: Channel;
  email: string | null;
  phone: string | null;
}): UserRow {
  const existing =
    identifier.channel === "email"
      ? one<UserRow>("SELECT * FROM users WHERE email = ?", identifier.email)
      : one<UserRow>("SELECT * FROM users WHERE phone = ?", identifier.phone);

  if (existing) return existing;

  const id = newId();
  const now = nowIso();
  run(
    "INSERT INTO users (id, name, email, phone, created_at, updated_at) VALUES (?, NULL, ?, ?, ?, ?)",
    id,
    identifier.email,
    identifier.phone,
    now,
    now,
  );

  const created = one<UserRow>("SELECT * FROM users WHERE id = ?", id);
  if (!created) throw new Error("Failed to create user");
  return created;
}

export function requestOtp(rawIdentifier: string): {
  challengeId: string;
  channel: Channel;
  sentTo: string;
  expiresAt: string;
  devCode?: string;
} {
  const identifier = normalizeIdentifier(rawIdentifier);
  const windowStart = new Date(Date.now() - OTP_WINDOW_MS).toISOString();
  const recent = one<{ count: number }>(
    "SELECT COUNT(*) AS count FROM otp_challenges WHERE identifier = ? AND created_at > ?",
    identifier.identifier,
    windowStart,
  );

  if ((recent?.count ?? 0) >= OTP_MAX_PER_WINDOW) {
    throw tooManyRequests("Too many codes requested. Try again in a few minutes.", {
      retryAfterSeconds: Math.round(OTP_WINDOW_MS / 1000),
    });
  }

  const user = findOrCreateUser(identifier);
  const challengeId = newId();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const now = nowIso();
  const expiresAt = isoFromNow(OTP_TTL_MS);

  // Only the most recent code should be usable.
  run(
    "UPDATE otp_challenges SET consumed_at = ? WHERE identifier = ? AND consumed_at IS NULL",
    now,
    identifier.identifier,
  );
  run(
    `INSERT INTO otp_challenges
       (id, user_id, identifier, channel, code_hash, attempts, expires_at, consumed_at, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, NULL, ?)`,
    challengeId,
    user.id,
    identifier.identifier,
    identifier.channel,
    hashOtp(challengeId, code),
    expiresAt,
    now,
  );

  const isProduction = process.env.NODE_ENV === "production";
  if (!isProduction) {
    console.info(`[auth] OTP for ${identifier.identifier}: ${code}`);
  }

  return {
    challengeId,
    channel: identifier.channel,
    sentTo: maskIdentifier(identifier.identifier, identifier.channel),
    expiresAt,
    ...(isProduction ? {} : { devCode: code }),
  };
}

export function verifyOtp(challengeId: string, code: string): {
  token: string;
  expiresAt: string;
  user: PublicUser;
} {
  const challenge = one<{
    id: string;
    user_id: string;
    code_hash: string;
    attempts: number;
    expires_at: string;
    consumed_at: string | null;
  }>("SELECT id, user_id, code_hash, attempts, expires_at, consumed_at FROM otp_challenges WHERE id = ?", challengeId);

  if (!challenge || challenge.consumed_at) {
    throw unauthorized("This code is no longer valid. Request a new one.");
  }
  if (new Date(challenge.expires_at).getTime() <= Date.now()) {
    throw unauthorized("This code has expired. Request a new one.");
  }
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    throw tooManyRequests("Too many incorrect attempts. Request a new code.");
  }
  if (!safeEqualHex(challenge.code_hash, hashOtp(challengeId, code))) {
    run("UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?", challengeId);
    throw unauthorized("That code is incorrect.");
  }

  const user = one<UserRow>("SELECT * FROM users WHERE id = ?", challenge.user_id);
  if (!user) throw unauthorized("This account is no longer available.");

  const now = nowIso();
  run("UPDATE otp_challenges SET consumed_at = ? WHERE id = ?", now, challengeId);

  const token = `bps_${randomBytes(32).toString("hex")}`;
  const expiresAt = isoFromNow(SESSION_TTL_MS);
  run(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
    newId(),
    user.id,
    hashToken(token),
    expiresAt,
    now,
    now,
  );

  return { token, expiresAt, user: serializeUser(user) };
}

function bearerToken(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (header) {
    const [scheme, token] = header.split(" ");
    if (scheme?.toLowerCase() === "bearer" && token?.trim()) return token.trim();
  }
  return request.cookies.get("buupass_session")?.value ?? null;
}

export function authenticateToken(token: string): SessionContext | null {
  if (!token) return null;

  const tokenHash = hashToken(token);
  const session = one<{
    id: string;
    user_id: string;
    expires_at: string;
  }>("SELECT id, user_id, expires_at FROM sessions WHERE token_hash = ?", tokenHash);

  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    run("DELETE FROM sessions WHERE id = ?", session.id);
    return null;
  }

  const user = one<UserRow>("SELECT * FROM users WHERE id = ?", session.user_id);
  if (!user) return null;

  run("UPDATE sessions SET last_used_at = ? WHERE id = ?", nowIso(), session.id);
  return { user, tokenHash };
}

export function authenticate(request: NextRequest): SessionContext | null {
  const token = bearerToken(request);
  return token ? authenticateToken(token) : null;
}

/** Returns the session if a valid token is present, otherwise null (no auth required). */
export function optionalUser(request: NextRequest): SessionContext | null {
  return authenticate(request);
}

export function requireUser(request: NextRequest): SessionContext {
  const session = authenticate(request);
  if (!session) throw unauthorized();
  return session;
}

export function isAdminUser(user: UserRow): boolean {
  const adminEmail = (process.env.ADMIN_EMAIL ?? "marcellomaria10733@gmail.com").trim().toLowerCase();
  return Boolean(adminEmail) && user.email?.toLowerCase() === adminEmail;
}

export function requireAdmin(request: NextRequest): SessionContext {
  const session = requireUser(request);
  if (!isAdminUser(session.user)) throw forbidden();
  return session;
}

export function loginAdmin(email: string, password: string) {
  validateAuthConfig();
  const expectedEmail = (process.env.ADMIN_EMAIL ?? "marcellomaria10733@gmail.com").trim().toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe123!";
  const emailMatches = email.trim().toLowerCase() === expectedEmail;
  const providedPassword = Buffer.from(password);
  const configuredPassword = Buffer.from(expectedPassword);
  const passwordMatches =
    providedPassword.length === configuredPassword.length &&
    timingSafeEqual(providedPassword, configuredPassword);

  if (!emailMatches || !passwordMatches) throw unauthorized("Invalid administrator email or password.");

  let user = one<UserRow>("SELECT * FROM users WHERE lower(email) = lower(?)", expectedEmail);
  if (!user) {
    const now = nowIso();
    run(
      "INSERT INTO users (id, name, email, phone, created_at, updated_at) VALUES (?, ?, ?, NULL, ?, ?)",
      newId(),
      "BuuPass Admin",
      expectedEmail,
      now,
      now,
    );
    user = one<UserRow>("SELECT * FROM users WHERE lower(email) = lower(?)", expectedEmail);
  }
  if (!user) throw unauthorized("Administrator account is unavailable.");

  const token = `bps_${randomBytes(32).toString("hex")}`;
  const expiresAt = isoFromNow(SESSION_TTL_MS);
  const now = nowIso();
  run(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)",
    newId(),
    user.id,
    hashToken(token),
    expiresAt,
    now,
    now,
  );
  return { token, expiresAt, user: serializeUser(user) };
}

export function logout(tokenHash: string): void {
  run("DELETE FROM sessions WHERE token_hash = ?", tokenHash);
}

export function updateProfile(
  userId: string,
  changes: { name?: string | null; email?: string | null },
): PublicUser {
  const user = one<UserRow>("SELECT * FROM users WHERE id = ?", userId);
  if (!user) throw unauthorized("This account is no longer available.");

  if (changes.email) {
    const owner = one<{ id: string }>("SELECT id FROM users WHERE email = ? AND id <> ?", changes.email, userId);
    if (owner) throw badRequest("That email address is already linked to another account.", { field: "email" });
  }

  run(
    "UPDATE users SET name = ?, email = ?, updated_at = ? WHERE id = ?",
    changes.name === undefined ? user.name : changes.name,
    changes.email === undefined ? user.email : changes.email,
    nowIso(),
    userId,
  );

  const updated = one<UserRow>("SELECT * FROM users WHERE id = ?", userId);
  if (!updated) throw unauthorized("This account is no longer available.");
  return serializeUser(updated);
}

export { serializeUser };

export type CustomerSummary = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
  booking_count: number;
  total_spent_cents: number;
  last_booking_at: string | null;
};

export function listAllUsers(): CustomerSummary[] {
  return all<CustomerSummary>(
    `SELECT u.id, u.name, u.email, u.phone, u.created_at, u.updated_at,
            COUNT(b.id) AS booking_count,
            COALESCE(SUM(CASE WHEN b.status <> 'cancelled' THEN b.total_cents ELSE 0 END), 0) AS total_spent_cents,
            MAX(b.created_at) AS last_booking_at
     FROM users u
     LEFT JOIN bookings b ON b.user_id = u.id
     GROUP BY u.id
     ORDER BY u.created_at DESC
     LIMIT 200`,
  ).map((user) => ({ ...user }));
}
