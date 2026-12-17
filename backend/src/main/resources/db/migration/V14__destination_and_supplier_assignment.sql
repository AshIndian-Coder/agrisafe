-- V14: destination manufacturer per lot/package + supplier assignment.
-- The nodal centre sets where a lot is headed when it is received; every
-- generated sub-lot (package) inherits that destination and is assigned to
-- the least-loaded supplier who carries it onward (direct when the plant is
-- within 200 km, relayed centre-to-centre beyond that).
ALTER TABLE lots ADD COLUMN destination_manufacturer_uuid VARCHAR(36) NULL;
ALTER TABLE lots ADD COLUMN destination_city VARCHAR(100) NULL;

ALTER TABLE packages ADD COLUMN destination_manufacturer_uuid VARCHAR(36) NULL;
ALTER TABLE packages ADD COLUMN destination_city VARCHAR(100) NULL;
ALTER TABLE packages ADD COLUMN assigned_supplier_uuid VARCHAR(36) NULL;
