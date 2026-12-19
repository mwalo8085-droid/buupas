-- Run this ONCE in the Neon SQL Editor (Neon dashboard -> your project -> SQL Editor).
-- It adds the column your deployed booking code is trying to save.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS access_token_hash TEXT;
