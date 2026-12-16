import { Request, Response, NextFunction } from "express";
import { pool } from "../db";
import { hashToken, isAdminUser } from "../routes/auth";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    created_at: string;
  };
  session?: {
    id: string;
    user_id: string;
    token_hash: string;
    expires_at: string;
  };
}

/**
 * Middleware: require a valid, non-expired session.
 * Attaches `req.user` and `req.session` when authentication succeeds.
 */
export function requireUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
    return;
  }

  const token = authHeader.substring(7);
  const tokenHash = hashToken(token);

  pool
    .query(
      "SELECT * FROM sessions WHERE token_hash = $1 AND expires_at > $2",
      [tokenHash, new Date().toISOString()]
    )
    .then((result) => {
      if (result.rows.length === 0) {
        res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
        return;
      }

      const session = result.rows[0];
      req.session = session;

      return pool.query("SELECT * FROM users WHERE id = $1", [session.user_id]);
    })
    .then((userResult) => {
      if (!userResult) return;
      if (userResult.rows.length === 0) {
        res.status(401).json({ error: { code: "unauthorized", message: "Account not found" } });
        return;
      }

      req.user = userResult.rows[0];
      next();
    })
    .catch(() => {
      res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
    });
}

/**
 * Middleware: require the authenticated user to be an administrator.
 * Must be used after requireUser.
 */
export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: { code: "unauthorized", message: "Sign in to continue" } });
    return;
  }

  if (!isAdminUser(req.user.email)) {
    res.status(403).json({ error: { code: "forbidden", message: "You do not have access to this resource." } });
    return;
  }

  next();
}
