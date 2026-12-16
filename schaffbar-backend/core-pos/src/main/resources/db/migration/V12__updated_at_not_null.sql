-- updated_at is the @Version of these entities: Hibernate sets it on every save, so it is never empty – but V1 left
-- it nullable in these four tables, unlike all the others. NOT NULL makes a row written outside Hibernate (a script,
-- a later migration) fail at once instead of at its next save. A row that has no value gets the last time known for it.

UPDATE schaffbar.rfid_tag_assignment SET updated_at = COALESCE(assignment_date, requested_at) WHERE updated_at IS NULL;
ALTER TABLE schaffbar.rfid_tag_assignment ALTER COLUMN updated_at SET NOT NULL;

UPDATE schaffbar.rfid_tag_assignment_history SET updated_at = unassignment_date WHERE updated_at IS NULL;
ALTER TABLE schaffbar.rfid_tag_assignment_history ALTER COLUMN updated_at SET NOT NULL;

UPDATE schaffbar.workshop_session SET updated_at = COALESCE(close_time, start_time) WHERE updated_at IS NULL;
ALTER TABLE schaffbar.workshop_session ALTER COLUMN updated_at SET NOT NULL;

UPDATE schaffbar.workshop_usage SET updated_at = COALESCE(exit_time, entry_time) WHERE updated_at IS NULL;
ALTER TABLE schaffbar.workshop_usage ALTER COLUMN updated_at SET NOT NULL;
