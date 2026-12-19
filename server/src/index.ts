import "dotenv/config"; // must be first so env vars are loaded before ./db runs
import express from "express";
import cors from "cors";
import { pool } from "./db";
import { runMigrations } from "./schema";
import authRoutes from "./routes/auth";
import bookingsRoutes from "./routes/bookings";
import busesRoutes from "./routes/buses";
import citiesRoutes from "./routes/cities";
import healthRoutes from "./routes/health";
import hotelsRoutes from "./routes/hotels";
import operatorsRoutes from "./routes/operators";
import paymentsRoutes from "./routes/payments";
import schedulesRoutes from "./routes/schedules";
import busTripsRoutes from "./routes/bus-trips";
import trainsRoutes from "./routes/trains";

const app: express.Application = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Health check
app.use("/api/v1", healthRoutes);

// Auth routes
app.use("/api/v1/auth", authRoutes);

// Bookings routes
app.use("/api/v1/bookings", bookingsRoutes);

// Buses routes
app.use("/api/v1/buses", busesRoutes);

// Cities routes
app.use("/api/v1/cities", citiesRoutes);

// Hotels routes
app.use("/api/v1/hotels", hotelsRoutes);

// Operators routes
app.use("/api/v1/operators", operatorsRoutes);

// Payments routes
app.use("/api/v1/payments", paymentsRoutes);

// Schedules routes
app.use("/api/v1/schedules", schedulesRoutes);

// Bus trips routes
app.use("/api/v1/bus/trips", busTripsRoutes);

// Trains routes
app.use("/api/v1/trains", trainsRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: { code: "not_found", message: "Route not found" } });
});

// Error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: { code: "internal_error", message: "Internal server error" } });
});

async function start() {
  try {
    // Run migrations (non-fatal if DB unavailable)
    try {
      await runMigrations();
      console.log("Database migrations completed");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn("Database migration failed (will retry on first request):", message);
    }

    app.listen(PORT, () => {
      console.log(`BuuPass server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

start();

export { app, pool };