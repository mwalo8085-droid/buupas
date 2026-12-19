import { Router } from "express";
import { pool } from "../db";

const router: Router = Router();

// GET /api/v1/schedules
router.get("/", async (req, res) => {
  const { routeId, operatorId, status } = req.query;
  let query = "SELECT * FROM schedules WHERE 1=1";
  const params: any[] = [];

  if (routeId) {
    params.push(routeId);
    query += ` AND route_id = $${params.length}`;
  }
  if (operatorId) {
    params.push(operatorId);
    query += ` AND operator_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    query += ` AND status = $${params.length}`;
  }

  query += " ORDER BY depart_time";
  const result = await pool.query(query, params);
  return res.json({ schedules: result.rows });
});

// GET /api/v1/schedules/:id
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const result = await pool.query("SELECT * FROM schedules WHERE id = $1", [id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Schedule not found." } });
  }
  return res.json({ schedule: result.rows[0] });
});

export default router;
