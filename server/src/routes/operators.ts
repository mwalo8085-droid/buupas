import { Router } from "express";
import { pool } from "../db";

const router: Router = Router();

// GET /api/v1/operators
router.get("/", async (req, res) => {
  const { query } = req.query;
  let result;
  if (query) {
    result = await pool.query(
      "SELECT * FROM operators WHERE lower(name) LIKE $1 OR lower(registration_number) LIKE $1 ORDER BY name",
      [`%${query}%`]
    );
  } else {
    result = await pool.query("SELECT * FROM operators ORDER BY name");
  }
  return res.json({ operators: result.rows });
});

// GET /api/v1/operators/:id
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const result = await pool.query("SELECT * FROM operators WHERE id = $1", [id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Operator not found." } });
  }
  return res.json({ operator: result.rows[0] });
});

export default router;
