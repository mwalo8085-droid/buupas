import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router, type Request, type Response } from "express";
import { pool, nowIso, newId, transaction } from "../db";

const router: Router = Router();

const scryptAsync = promisify(scrypt);

const SESSION_TTL_MS =
  Math.max(1, Number(process.env.SESSION_TTL_DAYS ?? 30) || 30) * 24 * 60 * 60 * 1000;

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_PER_WINDOW = 5;
const REGISTER_WINDOW_MS = 15 * 60 * 1000;
const REGISTER_MAX_PER_WINDOW = 5;

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export { hashToken, safeEqual };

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

function normalizeEmail(raw: string): string {
  const value = raw.trim();
  if (!value) throw new Error("Email address is required.");
  const email = value.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }
  if (email.length > 254) {
    throw new Error("Email address is too long.");
  }
  return email;
}

function validatePassword(password: string): void {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    throw new Error(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    throw new Error(`Password must be at most ${PASSWORD_MAX_LENGTH} characters.`);
  }
}

type AppError = Error & { statusCode?: number; details?: { message: string } };

function appError(message: string, statusCode: number): AppError {
  const error = new Error(message) as AppError;
  error.statusCode = statusCode;
  error.details = { message };
  return error;
}

// POST /auth/register
export async function registerCustomer(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body;

    const normalizedEmail = normalizeEmail(email);
    validatePassword(password);

    // Rate limit: 5 registrations per 15 minutes per email
    const windowStart = new Date(Date.now() - REGISTER_WINDOW_MS).toISOString();
    const recentResult = await pool.query(
      "SELECT COUNT(*) AS count FROM users WHERE email = $1 AND created_at > $2",
      [normalizedEmail, windowStart]
    );
    const recentCount = Number(recentResult.rows[0]?.count ?? 0);
    if (recentCount >= REGISTER_MAX_PER_WINDOW) {
      throw appError(
        "Too many registration attempts. Try again in a few minutes.",
        429
      );
    }

    const existing = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      throw appError(
        "An account with this email already exists.",
        409
      );
    }

    const passwordHash = await hashPassword(password);
    const id = newId();
    const now = nowIso();

    await pool.query(
      `INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, null, normalizedEmail, null, passwordHash, now, now]
    );

    const userResult = await pool.query(
      "SELECT id, name, email, phone, created_at, updated_at FROM users WHERE id = $1",
      [id]
    );
    const user = userResult.rows[0];

    return createAndSendSession(res, user);
  } catch (error) {
    if ((error as AppError).statusCode === 429 || (error as AppError).statusCode === 409) {
      res.status((error as AppError).statusCode).json({
        error: {
          code: (error as AppError).statusCode === 429 ? "rate_limited" : "email_already_registered",
          message: (error as AppError).details?.message || error.message,
        },
      });
      return;
    }
    res.status(400).json({
      error: { code: "invalid_request", message: error instanceof Error ? error.message : "Invalid request" },
    });
  }
}

// POST /auth/login
export async function loginCustomer(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body;

    const normalizedEmail = normalizeEmail(email);
    validatePassword(password);

    // Rate limit: 5 login attempts per 15 minutes per email
    const windowStart = new Date(Date.now() - LOGIN_WINDOW_MS).toISOString();
    const recentResult = await pool.query(
      "SELECT COUNT(*) AS count FROM users WHERE email = $1 AND created_at > $2",
      [normalizedEmail, windowStart]
    );
    const recentCount = Number(recentResult.rows[0]?.count ?? 0);
    if (recentCount >= LOGIN_MAX_PER_WINDOW) {
      throw appError(
        "Too many login attempts. Try again in a few minutes.",
        429
      );
    }

    const userResult = await pool.query(
      "SELECT id, name, email, phone, password_hash, created_at, updated_at FROM users WHERE email = $1",
      [normalizedEmail]
    );
    const user = userResult.rows[0];

    if (!user || !user.password_hash) {
      // Record failed attempt for rate limiting even when user doesn't exist
      await pool.query(
        `INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NULL, $5, $5)`,
        [newId(), null, normalizedEmail, null, nowIso()]
      );
      throw appError("Invalid email or password.", 401);
    }

    const passwordMatches = await verifyPassword(password, user.password_hash);
    if (!passwordMatches) {
      throw appError("Invalid email or password.", 401);
    }

    return createAndSendSession(res, user);
  } catch (error) {
    if ((error as AppError).statusCode === 429 || (error as AppError).statusCode === 401) {
      res.status((error as AppError).statusCode).json({
        error: {
          code: (error as AppError).statusCode === 429 ? "rate_limited" : "unauthorized",
          message: (error as AppError).details?.message || "Invalid email or password.",
        },
      });
      return;
    }
    res.status(400).json({
      error: { code: "invalid_request", message: error instanceof Error ? error.message : "Invalid request" },
    });
  }
}

async function createAndSendSession(res: Response, user: any): Promise<void> {
  const token = `bps_${randomBytes(32).toString("hex")}`;
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const now = nowIso();

  await pool.query(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, last_used_at)
     VALUES ($1, $2, $3, $4, $5, $5)`,
    [newId(), user.id, tokenHash, expiresAt, now]
  );

  res.status(200).json({
    tokenType: "Bearer",
    token,
    expiresAt,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      createdAt: user.created_at,
    },
  });
}

// POST /auth/admin/login
export async function loginAdmin(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body;

    const expectedEmail = process.env.ADMIN_EMAIL;
    const expectedPassword = process.env.ADMIN_PASSWORD;

    if (!expectedEmail || !expectedPassword) {
      res.status(500).json({
        error: { code: "configuration_error", message: "Administrator credentials are not configured." },
      });
      return;
    }

    if (isProduction()) {
      if (expectedEmail === "marcellomaria10733@gmail.com") {
        res.status(500).json({
          error: { code: "configuration_error", message: "ADMIN_EMAIL must be set to a non-default value in production." },
        });
        return;
      }
      if (expectedPassword === "ChangeMe123!") {
        res.status(500).json({
          error: { code: "configuration_error", message: "ADMIN_PASSWORD must be set to a non-default value in production." },
        });
        return;
      }
    }

    // Login rate limiting: 5 attempts per 15 minutes per admin email
    const windowStart = new Date(Date.now() - LOGIN_WINDOW_MS).toISOString();
    const attemptsResult = await pool.query(
      "SELECT COUNT(*) AS count FROM users WHERE email = $1 AND created_at > $2",
      [expectedEmail.toLowerCase(), windowStart]
    );
    const attemptCount = Number(attemptsResult.rows[0]?.count ?? 0);
    if (attemptCount >= LOGIN_MAX_PER_WINDOW) {
      res.status(429).json({
        error: {
          code: "rate_limited",
          message: "Too many login attempts. Try again in a few minutes.",
          retryAfterSeconds: Math.round(LOGIN_WINDOW_MS / 1000),
        },
      });
      return;
    }

    const emailMatches = safeEqual(email.trim().toLowerCase(), expectedEmail.trim().toLowerCase());
    const providedPassword = Buffer.from(password ?? "");
    const configuredPassword = Buffer.from(expectedPassword);
    const passwordMatches =
      providedPassword.length === configuredPassword.length &&
      timingSafeEqual(providedPassword, configuredPassword);

    if (!emailMatches || !passwordMatches) {
      // Record failed attempt for rate limiting
      await pool.query(
        `INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NULL, $5, $5)`,
        [newId(), null, expectedEmail.toLowerCase(), null, nowIso()]
      );
      res.status(401).json({
        error: { code: "unauthorized", message: "Invalid administrator email or password." },
      });
      return;
    }

    let result = await pool.query("SELECT * FROM users WHERE email = $1", [expectedEmail]);
    let user = result.rows[0];

    if (!user) {
      const insertResult = await pool.query(
        `INSERT INTO users (id, name, email, phone, password_hash, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NULL, $5, $5) RETURNING *`,
        [newId(), "BuuPass Admin", expectedEmail, null, nowIso()]
      );
      user = insertResult.rows[0];
    }

    const token = `bps_${randomBytes(32).toString("hex")}`;
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await pool.query(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, last_used_at)
       VALUES ($1, $2, $3, $4, $5, $5)`,
      [newId(), user.id, tokenHash, expiresAt, nowIso(), nowIso()]
    );

    res.status(200).json({
      tokenType: "Bearer",
      token,
      expiresAt,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    res.status(400).json({
      error: { code: "invalid_request", message: error instanceof Error ? error.message : "Invalid request" },
    });
  }
}

// POST /auth/logout
export async function logout(req: Request, res: Response): Promise<void> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    const tokenHash = hashToken(token);
    await pool.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
  }
  res.status(204).send();
}

// GET /auth/me
export async function getMe(req: Request, res: Response): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
    return;
  }

  const token = authHeader.substring(7);
  const tokenHash = hashToken(token);
  const result = await pool.query(
    "SELECT * FROM sessions WHERE token_hash = $1 AND expires_at > $2",
    [tokenHash, new Date().toISOString()]
  );

  if (result.rows.length === 0) {
    res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
    return;
  }

  const session = result.rows[0];
  const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [session.user_id]);
  if (userResult.rows.length === 0) {
    res.status(401).json({ error: { code: "unauthorized", message: "Account not found" } });
    return;
  }

  const user = userResult.rows[0];
  res.status(200).json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      createdAt: user.created_at,
    },
  });
}

export function isAdminUser(email: string | null | undefined): boolean {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return false;
  const expected = adminEmail.trim().toLowerCase();
  if (isProduction() && expected === "marcellomaria10733@gmail.com") return false;
  if (!email) return false;
  return safeEqual(email.trim().toLowerCase(), expected);
}

// Route registration
router.post("/register", registerCustomer);
router.post("/login", loginCustomer);
router.post("/admin/login", loginAdmin);
router.post("/logout", logout);
router.get("/me", getMe);

export default router;
