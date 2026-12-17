-- V17: bundle loads.
-- A carrier groups the bundles it is moving into one load with a single QR
-- and one transfer OTP. Custody of each bundle stays the source of truth;
-- the load only orchestrates the bulk handover.
CREATE TABLE bundle_loads (
    id BIGINT NOT NULL AUTO_INCREMENT,
    uuid VARCHAR(36) NOT NULL,
    load_id VARCHAR(64) NOT NULL,
    qr_id VARCHAR(64) NULL,
    leg VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    created_by_uuid VARCHAR(36) NULL,
    carrier_uuid VARCHAR(36) NULL,
    receiver_uuid VARCHAR(36) NULL,
    receiver_role VARCHAR(32) NULL,
    total_bundles INT NOT NULL DEFAULT 0,
    capacity_kg DECIMAL(12,3) NULL,
    notes VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    created_by VARCHAR(36) NULL,
    updated_by VARCHAR(36) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uk_bundle_loads_uuid (uuid),
    UNIQUE KEY uk_bundle_loads_load_id (load_id),
    INDEX idx_bundle_loads_qr (qr_id),
    INDEX idx_bundle_loads_status (status)
);

CREATE TABLE bundle_load_items (
    id BIGINT NOT NULL AUTO_INCREMENT,
    uuid VARCHAR(36) NOT NULL,
    load_id VARCHAR(64) NOT NULL,
    bundle_id VARCHAR(64) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    created_by VARCHAR(36) NULL,
    updated_by VARCHAR(36) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uk_bundle_load_items_uuid (uuid),
    INDEX idx_bundle_load_items_load (load_id),
    INDEX idx_bundle_load_items_bundle (bundle_id)
);
