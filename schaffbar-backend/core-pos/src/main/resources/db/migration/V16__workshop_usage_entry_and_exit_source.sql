-- WU-10: a workshop usage records where its check-in and its check-out were made – GATE (the gate keepers) or PORTAL
-- (staff, issue #8). Until now there was only the gate, so every usage so far came in at the gate, and every finished
-- one left there; the running usage (1 row on 2026-12-20) gets its exit source when it is checked out. The stored
-- events are not rewritten: an event records what was known then (WU-10, "Why").

ALTER TABLE schaffbar.workshop_usage ADD COLUMN entry_source VARCHAR(50);
UPDATE schaffbar.workshop_usage SET entry_source = 'GATE';
ALTER TABLE schaffbar.workshop_usage ALTER COLUMN entry_source SET NOT NULL;

ALTER TABLE schaffbar.workshop_usage ADD COLUMN exit_source VARCHAR(50);
UPDATE schaffbar.workshop_usage SET exit_source = 'GATE' WHERE exit_time IS NOT NULL;
