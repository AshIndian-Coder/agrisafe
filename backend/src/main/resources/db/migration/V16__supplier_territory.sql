-- V16: supplier territory. A supplier works out of a nodal centre and
-- covers the corridor around it; assignment prefers the supplier whose
-- territory contains the package's centre, then least load.
ALTER TABLE users ADD COLUMN base_center_id VARCHAR(64) NULL;
ALTER TABLE users ADD COLUMN territory VARCHAR(255) NULL;
