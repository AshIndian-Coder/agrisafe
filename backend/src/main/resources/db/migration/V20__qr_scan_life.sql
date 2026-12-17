-- V20: staged scan life for the permanent QR.
-- One printed QR per object forever, but the secret behind it is renewed per
-- stage with a limited number of legitimate scans and a set of roles allowed
-- to spend them. Any other scanner is reported to the government desk.
ALTER TABLE qr_credentials
    ADD COLUMN scan_life INT NULL,
    ADD COLUMN scan_count INT NOT NULL DEFAULT 0,
    ADD COLUMN allowed_scanner_roles VARCHAR(255) NULL,
    ADD COLUMN free_scanner_roles VARCHAR(255) NULL;

-- The rotating secret is gone from the application: scan history no longer
-- stores a code hash.
ALTER TABLE qr_scan_history MODIFY COLUMN rotating_code_hash VARCHAR(128) NULL;
