import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("./db-pg", () => ({
  getDb: vi.fn(),
  all: vi.fn(),
  one: vi.fn(),
  run: vi.fn(),
  transaction: vi.fn((fn) => fn()),
  nowIso: () => "2026-12-15T00:00:00.000Z",
  isoFromNow: (ms: number) => new Date(Date.now() + ms).toISOString(),
  newId: () => "test-id-0000",
}));

import {
  registerCustomer,
  loginCustomer,
  authenticateToken,
  logout,
  isAdminUser,
  loginAdmin,
} from "./auth";
import { one, run } from "./db-pg";

const mockedOne = vi.mocked(one);
const mockedRun = vi.mocked(run);

const future = new Date(Date.now() + 10 * 60 * 1000).toISOString();
const past = new Date(Date.now() - 10 * 60 * 1000).toISOString();

const trackedKeys = ["NODE_ENV", "ADMIN_EMAIL", "ADMIN_PASSWORD"];
const originalEnv: Record<string, string | undefined> = {};

function putEnv(key: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
  } else {
    Object.defineProperty(process.env, key, { value, configurable: true, writable: true, enumerable: true });
  }
}

function stubEnv(key: string, value: string | undefined): void {
  if (!(key in originalEnv)) originalEnv[key] = process.env[key];
  putEnv(key, value);
}
function restoreEnv(): void {
  for (const key of trackedKeys) {
    putEnv(key, originalEnv[key]);
  }
}

beforeEach(() => {
  vi.restoreAllMocks();
  mockedOne.mockReset();
  mockedRun.mockReset();
  restoreEnv();
  putEnv("NODE_ENV", "test");
  putEnv("ADMIN_EMAIL", "admin@example.com");
  putEnv("ADMIN_PASSWORD", "SecurePass1!");
  mockedOne.mockResolvedValue(undefined);
  mockedRun.mockResolvedValue({ changes: 1, lastInsertRowid: 1 });
});

afterEach(() => {
  restoreEnv();
});

const userId = "user_1";
const email = "user@example.com";
const password = "SecurePass123!";
const userRow = {
  id: userId,
  name: null,
  email,
  phone: null,
  password_hash: "297f0b8857170df93a36acc53cbe522f:2f68984ab8b57108c732d51e266995874fe98795d7e1cd455858f7b330876e017650c3891e6c919817051c076424d5fe8456284935a01e1502fa9488df3efe4d",
  created_at: "x",
  updated_at: "x",
};

describe("registerCustomer", () => {
  it("registers a new customer with email and password", async () => {
    mockedOne.mockResolvedValueOnce(undefined); // no existing user
    mockedRun.mockResolvedValue({ changes: 1, lastInsertRowid: 1 });
    mockedOne.mockResolvedValueOnce(userRow); // created user lookup

    const result = await registerCustomer(email, password);

    expect(result.token).toMatch(/^bps_/);
    expect(result.expiresAt).toBeDefined();
    expect(result.user.id).toBe(userId);
    expect(result.user.email).toBe(email);
  });

  it("rejects duplicate email registration", async () => {
    mockedOne.mockResolvedValue(userRow); // existing user

    await expect(registerCustomer(email, password)).rejects.toThrow(
      "An account with this email already exists."
    );
  });

  it("rejects invalid email format", async () => {
    await expect(registerCustomer("not-an-email", password)).rejects.toThrow(
      "Enter a valid email address."
    );
  });

  it("rejects short password", async () => {
    await expect(registerCustomer(email, "short")).rejects.toThrow(
      "Password must be at least 8 characters."
    );
  });

  it("works in production with valid admin credentials", async () => {
    putEnv("NODE_ENV", "production");
    putEnv("ADMIN_EMAIL", "admin@example.com");
    putEnv("ADMIN_PASSWORD", "SecurePass1!");

    mockedOne.mockResolvedValueOnce(undefined); // no existing user
    mockedRun.mockResolvedValue({ changes: 1, lastInsertRowid: 1 });
    mockedOne.mockResolvedValueOnce(userRow); // created user lookup

    const result = await registerCustomer(email, password);

    expect(result.token).toMatch(/^bps_/);
  });
});

describe("loginCustomer", () => {
  it("logs in with correct email and password", async () => {
    mockedOne.mockResolvedValueOnce(userRow); // user exists with correct password hash

    const result = await loginCustomer(email, password);

    expect(result.token).toMatch(/^bps_/);
    expect(result.expiresAt).toBeDefined();
    expect(result.user.id).toBe(userId);
  });

  it("rejects wrong password", async () => {
    mockedOne.mockResolvedValue({ ...userRow, password_hash: "wrong_hash" });

    await expect(loginCustomer(email, "wrongpassword")).rejects.toThrow(
      "Invalid email or password."
    );
  });

  it("rejects non-existent user", async () => {
    mockedOne.mockResolvedValue(undefined);

    await expect(loginCustomer(email, password)).rejects.toThrow(
      "Invalid email or password."
    );
  });

  it("rejects user without password hash (OTP-only user)", async () => {
    mockedOne.mockResolvedValue({ ...userRow, password_hash: null });

    await expect(loginCustomer(email, password)).rejects.toThrow(
      "Invalid email or password."
    );
  });
});

describe("authenticateToken", () => {
  it("returns a session context for a valid, non-expired token", async () => {
    const session = { id: "sess_1", user_id: userId, expires_at: future };
    const user = { id: userId, name: null, email: null, phone: null, created_at: "x", updated_at: "x" };
    mockedOne.mockResolvedValueOnce(session).mockResolvedValueOnce(user);

    const ctx = await authenticateToken(`bps_${"x".repeat(64)}`);

    expect(ctx).toBeDefined();
    expect(ctx!.user.id).toBe(userId);
    expect(typeof ctx!.tokenHash).toBe("string");
    expect(ctx!.tokenHash.length).toBeGreaterThan(0);
    expect(mockedRun).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE sessions SET last_used_at"),
      expect.anything(),
      "sess_1",
    );
  });

  it("deletes and returns null for an expired session", async () => {
    mockedOne.mockResolvedValue({ id: "sess_1", user_id: userId, expires_at: past });

    const ctx = await authenticateToken("some-token");

    expect(ctx).toBeNull();
    expect(mockedRun).toHaveBeenCalledWith(expect.stringContaining("DELETE FROM sessions"), "sess_1");
  });

  it("returns null for an unknown token", async () => {
    mockedOne.mockResolvedValue(undefined);

    const ctx = await authenticateToken("some-token");

    expect(ctx).toBeNull();
  });
});

describe("logout", () => {
  it("deletes the session identified by token hash", async () => {
    mockedRun.mockResolvedValue({ changes: 1, lastInsertRowid: 1 });

    await logout("some-token-hash");

    expect(mockedRun).toHaveBeenCalledWith(
      expect.stringContaining("DELETE FROM sessions WHERE token_hash = ?"),
      "some-token-hash",
    );
  });
});

describe("admin credentials in production", () => {
  it("loginAdmin refuses default ADMIN_EMAIL in production", async () => {
    stubEnv("NODE_ENV", "production");
    stubEnv("ADMIN_EMAIL", "marcellomaria10733@gmail.com");
    stubEnv("ADMIN_PASSWORD", "SecurePass1!");

    await expect(loginAdmin("marcellomaria10733@gmail.com", "SecurePass1!")).rejects.toThrow(
      /ADMIN_EMAIL/,
    );
  });

  it("loginAdmin refuses default ADMIN_PASSWORD in production", async () => {
    stubEnv("NODE_ENV", "production");
    stubEnv("ADMIN_EMAIL", "admin@example.com");
    stubEnv("ADMIN_PASSWORD", "ChangeMe123!");

    await expect(loginAdmin("admin@example.com", "ChangeMe123!")).rejects.toThrow(
      /ADMIN_PASSWORD/,
    );
  });

  it("loginAdmin does not throw outside production with default credentials", async () => {
    // beforeEach already set NODE_ENV=test.
    putEnv("ADMIN_EMAIL", "marcellomaria10733@gmail.com");
    putEnv("ADMIN_PASSWORD", "ChangeMe123!");

    const adminUser = { id: "admin_1", name: "BuuPass Admin", email: "marcellomaria10733@gmail.com", phone: null, created_at: "x", updated_at: "x" };
    mockedOne.mockResolvedValueOnce(undefined) // no existing admin user
      .mockResolvedValueOnce(adminUser); // created user lookup
    mockedRun.mockResolvedValue({ changes: 1, lastInsertRowid: 1 });

    await expect(loginAdmin("marcellomaria10733@gmail.com", "ChangeMe123!")).resolves.toBeDefined();
  });
});

describe("isAdminUser", () => {
  it("returns false in production when ADMIN_EMAIL is the default", () => {
    putEnv("NODE_ENV", "production");
    putEnv("ADMIN_EMAIL", "marcellomaria10733@gmail.com");

    expect(isAdminUser({ id: "u", name: null, email: "marcellomaria10733@gmail.com", phone: null, created_at: "x", updated_at: "x", password_hash: null })).toBe(false);
  });

  it("returns false in production when ADMIN_EMAIL is unset", () => {
    putEnv("NODE_ENV", "production");
    putEnv("ADMIN_EMAIL", undefined);

    expect(isAdminUser({ id: "u", name: null, email: "admin@example.com", phone: null, created_at: "x", updated_at: "x", password_hash: null })).toBe(false);
  });

  it("returns true in production when ADMIN_EMAIL matches a configured non-default value", () => {
    putEnv("NODE_ENV", "production");
    putEnv("ADMIN_EMAIL", "admin@example.com");

    expect(isAdminUser({ id: "u", name: null, email: "ADMIN@example.com", phone: null, created_at: "x", updated_at: "x", password_hash: null })).toBe(true);
  });

  it("matches the configured admin email outside production (no default required)", () => {
    putEnv("NODE_ENV", "test");
    putEnv("ADMIN_EMAIL", "marcellomaria10733@gmail.com");

    expect(isAdminUser({ id: "u", name: null, email: "marcellomaria10733@gmail.com", phone: null, created_at: "x", updated_at: "x", password_hash: null })).toBe(true);
    expect(isAdminUser({ id: "u", name: null, email: "other@example.com", phone: null, created_at: "x", updated_at: "x", password_hash: null })).toBe(false);
  });
});
