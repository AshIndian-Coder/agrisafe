-- V18: runtime admin settings + explicit test work-orders.
--
-- system_settings lets the admin console switch behaviour at runtime
-- (currently blockchain anchoring on/off) without editing .env and restarting.
--
-- test_requests is the work-order behind the testing queue: one row when a
-- package arrives at a nodal centre, completed when the bench records its
-- verdict. The queue is no longer guessed from package state alone.
CREATE TABLE system_settings (
    id BIGINT NOT NULL AUTO_INCREMENT,
    uuid VARCHAR(36) NOT NULL,
    setting_key VARCHAR(100) NOT NULL,
    setting_value VARCHAR(500) NOT NULL,
    description VARCHAR(255) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    created_by VARCHAR(36) NULL,
    updated_by VARCHAR(36) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uk_system_settings_uuid (uuid),
    UNIQUE KEY uk_system_settings_key (setting_key)
);

CREATE TABLE test_requests (
    id BIGINT NOT NULL AUTO_INCREMENT,
    uuid VARCHAR(36) NOT NULL,
    package_id VARCHAR(64) NOT NULL,
    nodal_center_id VARCHAR(64) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    requested_at DATETIME(6) NOT NULL,
    completed_at DATETIME(6) NULL,
    requested_by VARCHAR(36) NULL,
    completed_by VARCHAR(36) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    created_by VARCHAR(36) NULL,
    updated_by VARCHAR(36) NULL,
    version BIGINT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uk_test_requests_uuid (uuid),
    INDEX idx_test_requests_package (package_id),
    INDEX idx_test_requests_status (status),
    INDEX idx_test_requests_center (nodal_center_id)
);
