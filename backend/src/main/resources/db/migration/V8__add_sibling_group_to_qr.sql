-- Add sibling group column to qr_credentials.
--
-- QR credentials minted together for one physical object share a sibling
-- group id, so a scan can detect replay across sibling codes.
--
-- Restored to match the schema already present in the `agrisafe` database,
-- where this migration was previously applied under this exact name.
ALTER TABLE qr_credentials ADD COLUMN IF NOT EXISTS sibling_group_id VARCHAR(64) NULL;
