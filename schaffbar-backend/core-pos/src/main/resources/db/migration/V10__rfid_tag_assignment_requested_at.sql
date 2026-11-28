-- TA-13: a waiting request is cancelled after a timeout – the time of the request gets its own column.
-- Existing rows are filled from updated_at: for a waiting request it is the time of the request (a waiting request is
-- never changed), for an assigned one the time of the assignment – the real time of the request was never stored, and
-- nobody reads it for an assigned one.

ALTER TABLE schaffbar.rfid_tag_assignment ADD COLUMN requested_at TIMESTAMP WITHOUT TIME ZONE;

UPDATE schaffbar.rfid_tag_assignment SET requested_at = updated_at;

ALTER TABLE schaffbar.rfid_tag_assignment ALTER COLUMN requested_at SET NOT NULL;
