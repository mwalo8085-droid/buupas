import { Router } from "express";
import { pool } from "../db";
import { nowIso, newId } from "../db";

const router = Router();

// POST /auth/otp/request
router.post("/otp/request", async (req, res) => {
  const { identifier } = req.body;

  if (!identifier || typeof identifier !== "string") {
    return res.status(400).json({ error: { code: "invalid_request", message: "identifier is required" } });
  }

  const channel = identifier.includes("@") ? "email" : "sms";
  const code = Math.floor(Math.random() * 1000000).toString().padStart(6, "0");
  const challengeId = newId();
  const now = nowIso();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  await pool.query(
    `INSERT INTO otp_challenges (id, user_id, identifier, channel, code_hash, attempts, expires_at, created_at)
     VALUES ($1, $2, $3, $4, $5, 0, $6, $7)`,
    [challengeId, newId(), identifier, channel, code, expiresAt, now]
  );

  // In development, return the code so it can be tested
  const isDev = process.env.NODE_ENV !== "production";
  return res.status(201).json({
    challengeId,
    channel,
    sentTo: channel === "email" ? identifier.slice(0, 1) + "****" : identifier.slice(0, 5) + "***",
    expiresAt,
    ...(isDev ? { devCode: code } : {}),
  });
});

// POST /auth/otp/verify
router.post("/otp/verify", async (req, res) => {
  const { challengeId, code } = req.body;

  if (!challengeId || !code) {
    return res.status(400).json({ error: { code: "invalid_request", message: "challengeId and code are required" } });
  }

  const result = await pool.query(
    "SELECT * FROM otp_challenges WHERE id = $1 AND consumed_at IS NULL",
    [challengeId]
  );

  if (result.rows.length === 0) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Invalid or expired code" } });
  }

  const challenge = result.rows[0];

  if (new Date(challenge.expires_at) < new Date()) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Code has expired" } });
  }

  if (challenge.attempts >= 5) {
    return res.status(429).json({ error: { code: "too_many_requests", message: "Too many incorrect attempts" } });
  }

  if (challenge.code_hash !== code) {
    await pool.query("UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1", [challengeId]);
    return res.status(401).json({ error: { code: "unauthorized", message: "Incorrect code" } });
  }

  await pool.query("UPDATE otp_challenges SET consumed_at = $1 WHERE id = $2", [nowIso(), challengeId]);

  const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [challenge.user_id]);
  let user = userResult.rows[0];

  if (!user) {
    // Create user if doesn't exist
    const newUserResult = await pool.query(
      "INSERT INTO users (id, name, email, phone, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $5) RETURNING *",
      [challenge.user_id, "User", challenge.channel === "email" ? challenge.identifier : null, challenge.channel === "sms" ? challenge.identifier : null, nowIso()]
    );
    user = newUserResult.rows[0];
  }

  const token = newId();
  await pool.query(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES ($1, $2, $3, $4, $5, $5)",
    [newId(), user.id, code, nowIso(), nowIso()]
  );

  return res.json({
    tokenType: "Bearer",
    token,
    expiresAt: nowIso(),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      createdAt: user.created_at,
    },
  });
});

// POST /auth/admin/login
router.post("/admin/login", async (req, res) => {
  const { email, password } = req.body;

  const expectedEmail = process.env.ADMIN_EMAIL || "marcellomaria10733@gmail.com";
  const expectedPassword = process.env.ADMIN_PASSWORD || "ChangeMe123!";

  if (email !== expectedEmail || password !== expectedPassword) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Invalid administrator email or password" } });
  }

  let result = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
  let user = result.rows[0];

  if (!user) {
    const insertResult = await pool.query(
      "INSERT INTO users (id, name, email, phone, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $5) RETURNING *",
      [newId(), "BuuPass Admin", email, null, nowIso()]
    );
    user = insertResult.rows[0];
  }

  const token = newId();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await pool.query(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, last_used_at) VALUES ($1, $2, $3, $4, $5, $5)",
    [newId(), user.id, token, expiresAt, nowIso()]
  );

  return res.json({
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
});

// POST /auth/logout
router.post("/logout", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    await pool.query("DELETE FROM sessions WHERE token_hash = $1", [token]);
  }
  return res.status(204).send();
});

// GET /auth/me
router.get("/me", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const token = authHeader.substring(7);
  const result = await pool.query("SELECT * FROM sessions WHERE token_hash = $1 AND expires_at > $2", [token, new Date().toISOString()]);

  if (result.rows.length === 0) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
  }

  const session = result.rows[0];
  const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [session.user_id]);
  if (userResult.rows.length === 0) {
    return res.status(401).json({ error: { code: "unauthorized", message: "Account not found" } });
  }

  const user = userResult.rows[0];
  return res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      createdAt: user.created_at,
    },
  });
});

export default router;
