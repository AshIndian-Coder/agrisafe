-- V11: distinct item QRs per bundle (numbered items sharing one item QR,
-- separate from the bundle QR) + account age.
ALTER TABLE bundles ADD COLUMN item_qr_id VARCHAR(64) NULL;

CREATE TABLE bundle_items (
    id BIGINT NOT NULL AUTO_INCREMENT,
    uuid VARCHAR(36) NOT NULL,
    bundle_id VARCHAR(64) NOT NULL,
    item_number INT NOT NULL,
    item_qr_id VARCHAR(64) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    created_by VARCHAR(36) NULL,
    updated_by VARCHAR(36) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    INDEX idx_bundle_items_bundle (bundle_id),
    INDEX idx_bundle_items_qr (item_qr_id)
);

ALTER TABLE users ADD COLUMN age INT NULL;
