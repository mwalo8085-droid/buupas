import { Router } from "express";
import { pool } from "../db";

const router: Router = Router();

// GET /api/v1/trains
router.get("/", async (req, res) => {
  const result = await pool.query("SELECT * FROM trains ORDER BY created_at DESC");
  return res.json({ trains: result.rows });
});

// GET /api/v1/trains/:id
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const result = await pool.query("SELECT * FROM trains WHERE id = $1", [id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Train not found." } });
  }
  return res.json({ train: result.rows[0] });
});

export default router;
