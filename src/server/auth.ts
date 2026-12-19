import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { NextRequest } from "next/server";
import { all, isoFromNow, newId, nowIso, one, run } from "./db-pg";
import { badRequest, conflict, forbidden, tooManyRequests, unauthorized } from "./http";

const scryptAsync = promisify(scrypt);

export type UserRow = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  password_hash: string | null;
  created_at: string;
  updated_at: string;
};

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

const SESSION_TTL_MS =
  Math.max(1, Number(process.env.SESSION_TTL_DAYS ?? 30) || 30) * 24 * 60 * 60 * 1000;

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Validates that required auth configuration is present in production. */
function validateAuthConfig(): void {
  if (!isProduction()) return;

  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail || adminEmail === "marcellomaria10733@gmail.com") {
    throw new Error("ADMIN_EMAIL must be set to a non-default value in production.");
  }

  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword || adminPassword === "ChangeMe123!") {
    throw new Error("ADMIN_PASSWORD must be set to a non-default value in production.");
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [salt, key] = hash.split(":");
  if (!salt || !key) return false;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const keyBuffer = Buffer.from(key, "hex");
  if (derived.length !== keyBuffer.length) return false;
  return timingSafeEqual(derived, keyBuffer);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function normalizeIdentifier(raw: string): { identifier: string; channel: "email" | "sms" } {
  const value = raw.trim();
  if (!value) throw new Error("Enter your mobile number or email address.");
  if (value.includes("@")) {
    const email = value.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw new Error("Enter a valid email address.");
    }
    return { identifier: email, channel: "email" };
  }
  let phone = value.replace(/[\s()\-.]/g, "");
  if (phone.startsWith("00")) phone = `+${phone.slice(2)}`;
  if (phone.startsWith("0")) phone = `+254${phone.slice(1)}`;
  else if (phone.startsWith("254")) phone = `+${phone}`;
  else if (/^[17]\d{8}$/.test(phone)) phone = `+254${phone}`;
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new Error("Enter a valid mobile number.");
  }
  return { identifier: phone, channel: "sms" };
}

export function normalizePhone(raw: string, field = "phone"): string {
  const result = normalizeIdentifier(raw);
  if (result.channel !== "sms") {
    throw new Error(`"${field}" must be a valid mobile number.`);
  }
  return result.identifier;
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

async function findUserByEmail(email: string): Promise<UserRow | undefined> {
  return await one<UserRow>("SELECT * FROM users WHERE email = ?", email);
}

async function findUserById(id: string): Promise<UserRow | undefined> {
  return await one<UserRow>("SELECT * FROM users WHERE id = ?", id);
}

/** Register a new customer account with email and password. Registration is optional. */
/** True when the address is the configured administrator login; customers must never be able to claim it. */
function isReservedAdminEmail(email: string): boolean {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(configured) && email.trim().toLowerCase() === configured;
}

export async function registerCustomer(
  email: string,
  password: string,
): Promise<{
  token: string;
  expiresAt: string;
  user: PublicUser;
}> {
  validateAuthConfig();

  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw badRequest("Enter a valid email address.", { field: "email" });
  }
  if (normalizedEmail.length > 254) {
    throw badRequest("Email address is too long.", { field: "email" });
  }
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    throw badRequest(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`, {
      field: "password",
    });
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    throw badRequest(`Password must be at most ${PASSWORD_MAX_LENGTH} characters.`, {
      field: "password",
    });
  }

  const existing = await findUserByEmail(normalizedEmail);
  if (existing || isReservedAdminEmail(normalizedEmail)) {
    throw conflict("email_already_registered", "An account with this email already exists.", {
      field: "email",
    });
  }

  const passwordHash = await hashPassword(password);
  const id = newId();
  const now = nowIso();

  await run(
    "INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    id,
    null,
    normalizedEmail,
    null,
    passwordHash,
    now,
    now,
  );

  const created = await findUserById(id);
  if (!created) throw new Error("Failed to create user");

  return await createSession(created);
}

/** Log in a customer with email and password. Login is optional. */
export async function loginCustomer(
  email: string,
  password: string,
): Promise<{
  token: string;
  expiresAt: string;
  user: PublicUser;
}> {
  validateAuthConfig();

  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);
  if (!user || !user.password_hash) {
    throw unauthorized("Invalid email or password.");
  }

  const passwordMatches = await verifyPassword(password, user.password_hash);
  if (!passwordMatches) {
    throw unauthorized("Invalid email or password.");
  }

  return await createSession(user);
}

async function createSession(user: UserRow): Promise<{
  token: string;
  expiresAt: string;
  user: PublicUser;
}> {
  const token = `bps_${randomBytes(32).toString("hex")}`;
  const expiresAt = isoFromNow(SESSION_TTL_MS);
  const now = nowIso();

  await run(
    `INSERT INTO sessions
      (id, user_id, token_hash, expires_at, created_at, last_used_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    newId(),
    user.id,
    hashToken(token),
    expiresAt,
    now,
    now,
  );

  return {
    token,
    expiresAt,
    user: serializeUser(user),
  };
}

function bearerToken(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (header) {
    const [scheme, token] = header.split(" ");
    if (scheme?.toLowerCase() === "bearer" && token?.trim()) return token.trim();
  }
  return request.cookies.get("buupass_session")?.value ?? null;
}

export async function authenticateToken(token: string): Promise<SessionContext | null> {
  if (!token) return null;

  const tokenHash = hashToken(token);
  const session = await one<{
    id: string;
    user_id: string;
    expires_at: string;
  }>("SELECT id, user_id, expires_at FROM sessions WHERE token_hash = ?", tokenHash);

  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await run("DELETE FROM sessions WHERE id = ?", session.id);
    return null;
  }

  const user = await one<UserRow>("SELECT * FROM users WHERE id = ?", session.user_id);
  if (!user) return null;

  await run("UPDATE sessions SET last_used_at = ? WHERE id = ?", nowIso(), session.id);
  return { user, tokenHash };
}

export async function authenticate(request: NextRequest): Promise<SessionContext | null> {
  const token = bearerToken(request);
  return token ? await authenticateToken(token) : null;
}

/** Returns the session if a valid token is present, otherwise null (no auth required). */
export async function optionalUser(request: NextRequest): Promise<SessionContext | null> {
  return await authenticate(request);
}

export async function requireUser(request: NextRequest): Promise<SessionContext> {
  const session = await authenticate(request);
  if (!session) throw unauthorized();
  return session;
}

export function isAdminUser(user: UserRow): boolean {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return false;
  const expected = adminEmail.trim().toLowerCase();
  // Never silently authenticate using the default administrator credential in production.
  if (isProduction() && expected === "marcellomaria10733@gmail.com") return false;
  return Boolean(expected) && user.email?.toLowerCase() === expected;
}

export async function requireAdmin(request: NextRequest): Promise<SessionContext> {
  const session = await requireUser(request);
  if (!isAdminUser(session.user)) throw forbidden();
  return session;
}

export async function loginAdmin(email: string, password: string) {
  validateAuthConfig();
  const expectedEmail = (process.env.ADMIN_EMAIL ?? "marcellomaria10733@gmail.com")
    .trim()
    .toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe123!";
  const emailMatches = email.trim().toLowerCase() === expectedEmail;
  const providedPassword = Buffer.from(password);
  const configuredPassword = Buffer.from(expectedPassword);
  const passwordMatches =
    providedPassword.length === configuredPassword.length &&
    timingSafeEqual(providedPassword, configuredPassword);

  if (!emailMatches || !passwordMatches)
    throw unauthorized("Invalid administrator email or password.");

  let user = await one<UserRow>("SELECT * FROM users WHERE lower(email) = lower(?)", expectedEmail);
  if (!user) {
    const now = nowIso();
    await run(
      "INSERT INTO users (id, name, email, phone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      newId(),
      "BuuPass Admin",
      expectedEmail,
      null,
      now,
      now,
    );
    user = await one<UserRow>("SELECT * FROM users WHERE lower(email) = lower(?)", expectedEmail);
  }
  if (!user) throw unauthorized("Administrator account is unavailable.");

  return await createSession(user);
}

export async function logout(tokenHash: string): Promise<void> {
  await run("DELETE FROM sessions WHERE token_hash = ?", tokenHash);
}

export async function updateProfile(
  userId: string,
  changes: { name?: string | null; email?: string | null; password?: string | null },
): Promise<PublicUser> {
  const user = await one<UserRow>("SELECT * FROM users WHERE id = ?", userId);
  if (!user) throw unauthorized("This account is no longer available.");

  if (changes.email && isReservedAdminEmail(changes.email) && !isAdminUser(user)) {
    throw badRequest("That email address is already linked to another account.", {
      field: "email",
    });
  }

  if (changes.email) {
    const owner = await one<{ id: string }>(
      "SELECT id FROM users WHERE email = ? AND id <> ?",
      changes.email,
      userId,
    );
    if (owner)
      throw badRequest("That email address is already linked to another account.", {
        field: "email",
      });
  }

  const updateFields: string[] = [];
  const params: (string | null)[] = [];

  if (changes.name !== undefined) {
    updateFields.push("name = ?");
    params.push(changes.name);
  }
  if (changes.email !== undefined) {
    updateFields.push("email = ?");
    params.push(changes.email);
  }
  if (changes.password !== undefined) {
    if (typeof changes.password !== "string" || changes.password.length < PASSWORD_MIN_LENGTH) {
      throw badRequest(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`, {
        field: "password",
      });
    }
    const passwordHash = await hashPassword(changes.password);
    updateFields.push("password_hash = ?");
    params.push(passwordHash);
  }

  if (updateFields.length === 0) {
    return serializeUser(user);
  }

  updateFields.push("updated_at = ?");
  params.push(nowIso(), userId);

  await run(`UPDATE users SET ${updateFields.join(", ")} WHERE id = ?`, ...params);

  const updated = await one<UserRow>("SELECT * FROM users WHERE id = ?", userId);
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

export async function listAllUsers(): Promise<CustomerSummary[]> {
  const users = await all<CustomerSummary>(
    `SELECT u.id, u.name, u.email, u.phone, u.created_at, u.updated_at,
            COUNT(b.id) AS booking_count,
            COALESCE(SUM(CASE WHEN b.status <> 'cancelled' THEN b.total_cents ELSE 0 END), 0) AS total_spent_cents,
            MAX(b.created_at) AS last_booking_at
     FROM users u
     LEFT JOIN bookings b ON b.user_id = u.id
     GROUP BY u.id
     ORDER BY u.created_at DESC
     LIMIT 200`,
  );
  return users.map((user: CustomerSummary) => ({ ...user }));
}
