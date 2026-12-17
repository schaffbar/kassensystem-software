-- The outbox stores the payload of an event as JSONB instead of TEXT: PostgreSQL checks that it is valid JSON, and a
-- payload can be read with SQL (payload->>'id') – for debugging and a later outbox relay.
-- Until now the column held the whole event (id, type, version, aggregate, timestamp, payload, owner); all but the
-- payload are columns of their own, so only the payload is kept. Every row was written by Jackson and converts.

ALTER TABLE schaffbar.outbox_event ALTER COLUMN payload TYPE JSONB USING (payload::jsonb) -> 'payload';
