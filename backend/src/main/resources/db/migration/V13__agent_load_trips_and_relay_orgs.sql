-- V13: collecting-agent load trips.
-- A collecting agent carries many lots at once (bounded by the vehicle's
-- capacity in kg). All lots in one load travel together and are handed over
-- at the nodal centre under ONE unified OTP + report, instead of one OTP
-- per lot. Also records agent rejections for the load report, and seeds
-- manufacturer organisations (with plant cities) so relay routing has a
-- real destination to aim at.
ALTER TABLE users ADD COLUMN vehicle_capacity_kg DECIMAL(12,3) NULL;

ALTER TABLE lots ADD COLUMN trip_id BIGINT NULL;
ALTER TABLE lots ADD COLUMN rejected_by VARCHAR(36) NULL;
ALTER TABLE lots ADD COLUMN rejected_at DATETIME(6) NULL;
ALTER TABLE lots ADD COLUMN rejected_reason VARCHAR(500) NULL;

CREATE TABLE agent_trips (
    id BIGINT NOT NULL AUTO_INCREMENT,
    uuid VARCHAR(36) NOT NULL,
    agent_uuid VARCHAR(36) NOT NULL,
    nodal_center_id VARCHAR(64) NULL,
    capacity_kg DECIMAL(12,3) NOT NULL DEFAULT 1000,
    total_kg DECIMAL(12,3) NOT NULL DEFAULT 0,
    status VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    otp_hash VARCHAR(128) NULL,
    otp_expires_at DATETIME(6) NULL,
    otp_verified_by VARCHAR(36) NULL,
    otp_verified_at DATETIME(6) NULL,
    delivered_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    created_by VARCHAR(36) NULL,
    updated_by VARCHAR(36) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uk_agent_trips_uuid (uuid),
    INDEX idx_agent_trips_agent (agent_uuid, status)
);

-- Relay destinations: manufacturer plants with known cities. The Nagpur
-- plant is a genuine multi-hop journey from the Mumbai/Pune centres, so
-- supplier dispatch relays through Nashik and re-tests there.
INSERT IGNORE INTO organizations
    (id, uuid, organization_id, legal_name, trade_name, org_type, status, city, state, country, created_at, updated_at, version, active)
VALUES
    (9001, UUID(), 'ORG-MFR-NAGPUR', 'Abhay Sharma Agro Processing', 'Abhay Sharma Agro', 'MANUFACTURER', 'APPROVED', 'Nagpur', 'Maharashtra', 'India', NOW(6), NOW(6), 0, 1),
    (9002, UUID(), 'ORG-MFR-PUNE', 'Khalnayak Agro Mills', 'Khalnayak Agro', 'MANUFACTURER', 'APPROVED', 'Pune', 'Maharashtra', 'India', NOW(6), NOW(6), 0, 1);

UPDATE users SET organization_id = 9001 WHERE email = 'abhaysharma26112010@gmail.com';
UPDATE users SET organization_id = 9002 WHERE email = 'mrkhalnayak942005@gmail.com';
