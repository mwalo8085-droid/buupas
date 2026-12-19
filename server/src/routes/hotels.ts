import { Router } from "express";
import { pool } from "../db";

const router: Router = Router();

// GET /api/v1/hotels - Search hotels
router.get("/", async (req, res) => {
  const { destination, checkIn, checkOut, rooms, adults, children } = req.query;

  let query = "SELECT * FROM hotels WHERE 1=1";
  const params: any[] = [];

  if (destination) {
    params.push(`%${destination}%`);
    query += ` AND (lower(name) LIKE $${params.length} OR lower(slug) LIKE $${params.length})`;
  }

  const result = await pool.query(query, params);
  return res.json({ hotels: result.rows });
});

// GET /api/v1/hotels/:slug
router.get("/:slug", async (req, res) => {
  const { slug } = req.params;
  const result = await pool.query("SELECT * FROM hotels WHERE slug = $1", [slug]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: { code: "not_found", message: "Hotel not found." } });
  }
  return res.json({ hotel: result.rows[0] });
});

export default router;
