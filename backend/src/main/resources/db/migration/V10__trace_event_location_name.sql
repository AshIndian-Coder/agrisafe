-- V10: record the real-world place name on trace events (reverse-geocoded
-- client-side at handover time, e.g. "Andheri West, Mumbai").
ALTER TABLE trace_events ADD COLUMN location_name VARCHAR(255) NULL;
