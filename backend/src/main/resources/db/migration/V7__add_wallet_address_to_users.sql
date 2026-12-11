-- Add wallet address column to users (Polygon Amoy wallet for on-chain anchoring).
--
-- Restored to match the schema already present in the `agrisafe` database,
-- where this migration was previously applied under this exact name.
ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_address VARCHAR(42) NULL;
