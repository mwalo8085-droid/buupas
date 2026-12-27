import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { all, nowIso, one, run } from "../db";

/**
 * Settings an administrator manages from the dashboard (payment method, gateway credentials) live
 * in the `system_settings` table, not in environment variables. Anything secret is encrypted with
 * AES-256-GCM before it is stored, so a copy of the database alone never reveals it.
 *
 * The encryption key comes from `SETTINGS_ENCRYPTION_KEY` when it is set, otherwise it is derived
 * from the database connection string, which a database dump does not contain. If the key changes
 * (for example the database password is rotated), saved secrets can no longer be read and the
 * administrator simply enters them again; nothing else breaks.
 */
function secretMaterial(): string {
  const secret = process.env.SETTINGS_ENCRYPTION_KEY || process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!secret) throw new Error("No secret is available to protect stored credentials.");
  return secret;
}

function encryptionKey(): Buffer {
  return createHash("sha256").update(`buupass-settings-encryption-v1:${secretMaterial()}`).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1:${Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64")}`;
}

/** The decrypted text, or null if it was not encrypted with the current key. */
export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored || !stored.startsWith("v1:")) return null;
  try {
    const raw = Buffer.from(stored.slice(3), "base64");
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

function signingKey(): Buffer {
  return createHash("sha256").update(`buupass-settings-signing-v1:${secretMaterial()}`).digest();
}

/** A token that proves a callback URL was issued by this server for exactly this value. */
export function signValue(value: string): string {
  return createHmac("sha256", signingKey()).update(value).digest("hex");
}

export function verifySignedValue(value: string, token: string | null | undefined): boolean {
  if (!token) return false;
  const expected = Buffer.from(signValue(value));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export async function getSetting(key: string): Promise<string | null> {
  const row = await one<{ value: string }>("SELECT value FROM system_settings WHERE key = ?", key);
  return row ? row.value : null;
}

export async function getSettings(keys: string[]): Promise<Record<string, string>> {
  if (keys.length === 0) return {};
  const rows = await all<{ key: string; value: string }>(
    `SELECT key, value FROM system_settings WHERE key IN (${keys.map(() => "?").join(", ")})`,
    ...keys,
  );
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export async function setSetting(key: string, value: string): Promise<void> {
  await run(
    `INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
    key,
    value,
    nowIso(),
  );
}

export async function deleteSettings(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await run(`DELETE FROM system_settings WHERE key IN (${keys.map(() => "?").join(", ")})`, ...keys);
}
