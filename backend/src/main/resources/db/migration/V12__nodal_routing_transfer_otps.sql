-- V12: nodal routing assignments, relay tracking, frozen rotating codes,
-- and supplier transfer OTPs.
ALTER TABLE lots ADD COLUMN assigned_center_id VARCHAR(64) NULL;
ALTER TABLE lots ADD COLUMN assigned_agent_uuid VARCHAR(64) NULL;

ALTER TABLE packages ADD COLUMN nodal_center_id VARCHAR(64) NULL;
ALTER TABLE packages ADD COLUMN relay_destination_id VARCHAR(64) NULL;

ALTER TABLE qr_credentials ADD COLUMN locked_rotating_code_hash VARCHAR(128) NULL;

CREATE TABLE supplier_transfer_otps (
    id BIGINT NOT NULL AUTO_INCREMENT,
    uuid VARCHAR(36) NOT NULL,
    carrier_uuid VARCHAR(36) NOT NULL,
    receiver_uuid VARCHAR(36) NOT NULL,
    object_type VARCHAR(32) NOT NULL,
    object_ids VARCHAR(2000) NOT NULL,
    otp_hash VARCHAR(128) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    verified_at DATETIME(6) NULL,
    consumed_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    created_by VARCHAR(36) NULL,
    updated_by VARCHAR(36) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uk_transfer_otps_uuid (uuid),
    INDEX idx_transfer_otps_pair (receiver_uuid, carrier_uuid)
);
