-- V15: supplier carrier hop for bundles.
-- A bundle now moves manufacturer -> supplier (carrier) -> distributor and
-- distributor -> supplier (carrier) -> retailer. The next destination is
-- recorded when the current holder releases the bundle so the carrier knows
-- where to deliver it without re-picking the receiver.
ALTER TABLE bundles ADD COLUMN next_destination_uuid VARCHAR(36) NULL;
ALTER TABLE bundles ADD COLUMN next_destination_role VARCHAR(32) NULL;
