import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import type { Request, Response } from "express";
import type { PoolClient } from "pg";

process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://localhost:5432/test";

let clientQueryHandlers: Array<(sql: string, params?: any[]) => any> = [];
let poolQueryHandlers: Array<(sql: string, params?: any[]) => any> = [];

vi.mock("../db", () => {
  const mockClient = {
    query: vi.fn((sql: string, params?: any[]) => {
      const handler = clientQueryHandlers.shift();
      if (handler) return Promise.resolve(handler(sql, params));
      return Promise.resolve({ rows: [], rowCount: 0 });
    }),
    release: vi.fn(),
  };

  async function mockTransaction(fn: (client: PoolClient) => Promise<any>) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  return {
    pool: {
      query: vi.fn((sql: string, params?: any[]) => {
        const handler = poolQueryHandlers.shift();
        if (handler) return Promise.resolve(handler(sql, params));
        return Promise.resolve({ rows: [], rowCount: 0 });
      }),
      connect: vi.fn().mockResolvedValue(mockClient),
    },
    nowIso: () => "2026-12-15T00:00:00.000Z",
    newId: () => "test-id-0000",
    transaction: mockTransaction,
  };
});

import {
  registerCustomer,
  loginCustomer,
  logout,
  getMe,
  hashToken,
  safeEqual,
  isAdminUser,
  loginAdmin,
} from "./auth";
import { pool } from "../db";

const mockedPool = vi.mocked(pool);
const mockedQuery = vi.mocked(mockedPool.query);

const userId = "user_1";
const email = "user@example.com";
const password = "SecurePass123!";
const future = new Date(Date.now() + 10 * 60 * 1000).toISOString();
const past = new Date(Date.now() - 10 * 60 * 1000).toISOString();
const passwordHash = "297f0b8857170df93a36acc53cbe522f:2f68984ab8b57108c732d51e266995874fe98795d7e1cd455858f7b330876e017650c3891e6c919817051c076424d5fe8456284935a01e1502fa9488df3efe4d";

function mockClientQueryResults(results: Array<{ rows: unknown[]; rowCount: number }>): void {
  results.forEach((result) => {
    clientQueryHandlers.push(() => result);
  });
}

function mockPoolQueryOnce(rows: unknown[]): void {
  poolQueryHandlers.push(() => ({ rows, rowCount: rows.length }));
}

function createMockReq(body: any = {}, headers: Record<string, string> = {}): Request {
  return { body, headers } as unknown as Request;
}

type MockRes = Response & {
  status: ReturnType<typeof vi.fn>;
  json: ReturnType<typeof vi.fn>;
  send: ReturnType<typeof vi.fn>;
};

function createMockRes(): MockRes {
  const statusMock = vi.fn();
  const jsonMock = vi.fn();
  const sendMock = vi.fn();
  const retVal = { status: statusMock, json: jsonMock, send: sendMock };
  statusMock.mockReturnValue(retVal);
  jsonMock.mockReturnValue(retVal);
  sendMock.mockReturnValue(retVal);
  return retVal as unknown as MockRes;
}

beforeEach(() => {
  clientQueryHandlers = [];
  poolQueryHandlers = [];
  mockedQuery.mockClear();
  process.env.NODE_ENV = "test";
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.ADMIN_PASSWORD = "SecurePass1!";
  delete process.env.SESSION_TTL_DAYS;
});

afterEach(() => {
  process.env.NODE_ENV = "test";
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
});

describe("hashing and comparison", () => {
  it("hashToken produces a SHA-256 hex digest", () => {
    const token = "bps_abc123";
    const hashed = hashToken(token);
    expect(hashed).toHaveLength(64);
    expect(hashed).not.toBe(token);
    expect(hashed).toMatch(/^[0-9a-f]{64}$/);
  });

  it("safeEqual returns true for identical strings", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
  });

  it("safeEqual returns false for different strings", () => {
    expect(safeEqual("abc", "abd")).toBe(false);
  });

  it("safeEqual returns false for different lengths", () => {
    expect(safeEqual("abc", "abcd")).toBe(false);
  });

  it("raw tokens are never stored - hashToken differs from input", () => {
    const raw = "bps_" + "x".repeat(64);
    expect(hashToken(raw)).not.toBe(raw);
  });
});

describe("isAdminUser", () => {
  it("returns true when email matches configured admin email", () => {
    expect(isAdminUser("admin@example.com")).toBe(true);
    expect(isAdminUser("ADMIN@example.com")).toBe(true);
  });

  it("returns false for non-admin email", () => {
    expect(isAdminUser("user@example.com")).toBe(false);
  });

  it("returns false when email is null", () => {
    expect(isAdminUser(null)).toBe(false);
  });

  it("returns false in production when ADMIN_EMAIL is default", () => {
    process.env.NODE_ENV = "production";
    process.env.ADMIN_EMAIL = "marcellomaria10733@gmail.com";
    expect(isAdminUser("marcellomaria10733@gmail.com")).toBe(false);
  });

  it("returns false in production when ADMIN_EMAIL is unset", () => {
    process.env.NODE_ENV = "production";
    delete process.env.ADMIN_EMAIL;
    expect(isAdminUser("admin@example.com")).toBe(false);
  });

  it("returns true in production when ADMIN_EMAIL matches non-default value", () => {
    process.env.NODE_ENV = "production";
    process.env.ADMIN_EMAIL = "admin@example.com";
    expect(isAdminUser("admin@example.com")).toBe(true);
  });
});

describe("registerCustomer", () => {
  it("registers a new customer with email and password", async () => {
    const req = createMockReq({ email, password });
    const res = createMockRes();

    mockPoolQueryOnce([{ count: 0 }]); // rate limit check
    mockPoolQueryOnce([]); // no existing user
    mockPoolQueryOnce([]); // insert user
    mockPoolQueryOnce([{ id: userId, name: null, email, phone: null, created_at: "x", updated_at: "x" }]); // user lookup

    await registerCustomer(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const json = res.json.mock.calls[0][0];
    expect(json.token).toBeDefined();
    expect(json.token).toMatch(/^bps_/);
    expect(json.expiresAt).toBeDefined();
    expect(json.user.id).toBe(userId);
    expect(json.user.email).toBe(email);
  });

  it("rejects duplicate email registration", async () => {
    const req = createMockReq({ email, password });
    const res = createMockRes();

    mockPoolQueryOnce([{ count: 0 }]); // rate limit check
    mockPoolQueryOnce([{ id: "existing" }]); // existing user

    await registerCustomer(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    const json = res.json.mock.calls[0][0];
    expect(json.error.code).toBe("email_already_registered");
  });

  it("rejects invalid email format", async () => {
    const req = createMockReq({ email: "not-an-email", password });
    const res = createMockRes();

    await registerCustomer(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("rejects short password", async () => {
    const req = createMockReq({ email, password: "short" });
    const res = createMockRes();

    await registerCustomer(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("loginCustomer", () => {
  it("logs in with correct email and password", async () => {
    const req = createMockReq({ email, password });
    const res = createMockRes();

    mockPoolQueryOnce([{ count: 0 }]); // rate limit check
    mockPoolQueryOnce([{ id: userId, name: null, email, phone: null, password_hash: passwordHash, created_at: "x", updated_at: "x" }]); // user lookup
    mockPoolQueryOnce([]); // insert session

    await loginCustomer(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const json = res.json.mock.calls[0][0];
    expect(json.token).toBeDefined();
    expect(json.token).toMatch(/^bps_/);
    expect(json.expiresAt).toBeDefined();
    expect(json.user.id).toBe(userId);
  });

  it("rejects wrong password", async () => {
    const req = createMockReq({ email, password: "wrongpassword" });
    const res = createMockRes();

    mockPoolQueryOnce([{ count: 0 }]); // rate limit check
    mockPoolQueryOnce([{ id: userId, name: null, email, phone: null, password_hash: passwordHash, created_at: "x", updated_at: "x" }]); // user lookup

    await loginCustomer(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    const json = res.json.mock.calls[0][0];
    expect(json.error.code).toBe("unauthorized");
  });

  it("rejects non-existent user", async () => {
    const req = createMockReq({ email, password });
    const res = createMockRes();

    mockPoolQueryOnce([{ count: 0 }]); // rate limit check
    mockPoolQueryOnce([]); // no user

    await loginCustomer(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });
});

describe("loginAdmin", () => {
  it("accepts valid admin credentials with timing-safe comparison", async () => {
    const req = createMockReq({ email: "admin@example.com", password: "SecurePass1!" });
    const res = createMockRes();

    mockPoolQueryOnce([{ count: 0 }]); // rate limit check
    mockPoolQueryOnce([]); // no existing user
    mockPoolQueryOnce([{ id: "admin_1", name: "BuuPass Admin", email: "admin@example.com", phone: null, created_at: "x", updated_at: "x" }]); // created user
    mockPoolQueryOnce([]); // insert session

    await loginAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const json = res.json.mock.calls[0][0];
    expect(json.token).toBeDefined();
    expect(json.token).toMatch(/^bps_/);
  });

  it("rejects invalid credentials", async () => {
    const req = createMockReq({ email: "admin@example.com", password: "WrongPassword!" });
    const res = createMockRes();

    mockPoolQueryOnce([{ count: 0 }]); // rate limit check
    mockPoolQueryOnce([]); // no user lookup needed since password check fails first... actually it checks password first

    await loginAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("rejects when admin credentials are not configured", async () => {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;

    const req = createMockReq({ email: "admin@example.com", password: "SecurePass1!" });
    const res = createMockRes();

    await loginAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("rejects default admin email in production", async () => {
    process.env.NODE_ENV = "production";
    process.env.ADMIN_EMAIL = "marcellomaria10733@gmail.com";
    process.env.ADMIN_PASSWORD = "SecurePass1!";

    const req = createMockReq({ email: "marcellomaria10733@gmail.com", password: "SecurePass1!" });
    const res = createMockRes();

    await loginAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("rejects default admin password in production", async () => {
    process.env.NODE_ENV = "production";
    process.env.ADMIN_EMAIL = "admin@example.com";
    process.env.ADMIN_PASSWORD = "ChangeMe123!";

    const req = createMockReq({ email: "admin@example.com", password: "ChangeMe123!" });
    const res = createMockRes();

    await loginAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("logout", () => {
  it("deletes session by token hash, not raw token", async () => {
    const req = createMockReq({}, { authorization: "Bearer bps_rawtoken123" });
    const res = createMockRes();

    mockPoolQueryOnce([]);

    await logout(req, res);

    expect(res.status).toHaveBeenCalledWith(204);
    const deleteCall = mockedQuery.mock.calls[0];
    const sql = deleteCall[0];
    const params = deleteCall[1];
    expect(sql).toContain("DELETE FROM sessions WHERE token_hash");
    expect(params[0]).toBe(hashToken("bps_rawtoken123"));
    expect(params[0]).not.toBe("bps_rawtoken123");
  });
});

describe("getMe", () => {
  it("returns user for valid session", async () => {
    const tokenHash = hashToken("bps_validtoken");
    const req = createMockReq({}, { authorization: "Bearer bps_validtoken" });
    const res = createMockRes();

    mockPoolQueryOnce([{ id: "sess_1", user_id: userId, token_hash: tokenHash, expires_at: future, created_at: "x", last_used_at: "x" }]); // session
    mockPoolQueryOnce([{ id: userId, name: "Test User", email: "user@example.com", phone: null, created_at: "x", updated_at: "x" }]); // user

    await getMe(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const json = res.json.mock.calls[0][0];
    expect(json.user.id).toBe(userId);
    expect(json.user.email).toBe("user@example.com");
  });

  it("rejects expired session", async () => {
    const req = createMockReq({}, { authorization: "Bearer bps_expiredtoken" });
    const res = createMockRes();

    mockPoolQueryOnce([]); // no valid session (expired)

    await getMe(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("rejects invalid session", async () => {
    const req = createMockReq({}, { authorization: "Bearer bps_invalidtoken" });
    const res = createMockRes();

    mockPoolQueryOnce([]);

    await getMe(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("rejects missing authorization header", async () => {
    const req = createMockReq({}, {});
    const res = createMockRes();

    await getMe(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });
});
