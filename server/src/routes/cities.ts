import { Router } from "express";
import { pool } from "../db";

const router: Router = Router();

// GET /api/v1/cities
router.get("/", async (req, res) => {
  try {
    const { query } = req.query;
    let result;
    if (query) {
      result = await pool.query(
        "SELECT * FROM cities WHERE lower(name) LIKE $1 OR lower(county) LIKE $1 OR lower(country) LIKE $1 ORDER BY name",
        [`%${query}%`]
      );
    } else {
      result = await pool.query("SELECT * FROM cities ORDER BY name");
    }
    return res.json({ cities: result.rows });
  } catch (error) {
    console.error("Database error:", error);
    return res.status(500).json({ error: { code: "database_error", message: "Database connection failed" } });
  }
});

export default router;
