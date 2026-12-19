import { Router } from "express";
import { pool } from "../db";

const router: Router = Router();

// GET /api/v1/health
router.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    return res.json({
      status: "ok",
      service: "buupass-api",
      version: "v1",
      database: "postgresql",
      time: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(500).json({
      status: "degraded",
      service: "buupass-api",
      version: "v1",
      database: "postgresql",
      time: new Date().toISOString(),
    });
  }
});

export default router;
