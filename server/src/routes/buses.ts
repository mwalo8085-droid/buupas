import { Router } from "express";
import { pool } from "../db";

const router: Router = Router();

// GET /api/v1/buses
router.get("/", async (req, res) => {
  const result = await pool.query("SELECT * FROM buses ORDER BY created_at DESC");
  return res.json({ buses: result.rows });
});

// GET /api/v1/buses/:id
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const result = await pool.query("SELECT * FROM buses WHERE id = $1", [id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Bus not found." } });
  }
  return res.json({ bus: result.rows[0] });
});

export default router;
