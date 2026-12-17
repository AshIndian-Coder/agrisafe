-- V19: one OTP mechanism.
-- The collecting-agent load OTP now lives in supplier_transfer_otps like every
-- other transfer code. A code can be issued before the receiver is known (the
-- nodal centre binds itself when it verifies), so the receiver is nullable.
ALTER TABLE supplier_transfer_otps MODIFY COLUMN receiver_uuid VARCHAR(36) NULL;
