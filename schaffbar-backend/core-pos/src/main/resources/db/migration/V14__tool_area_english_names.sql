-- The areas of the tools get English names like the rest of the code (issue #29): HOLZ -> WOOD, METALL -> METAL,
-- KREATIV -> CREATIVE, FABLAB stays. There is no production yet, so the old data is rewritten instead of kept:
-- the tools and the stored tool events (TOOL_CREATED, TOOL_UPDATED carry area as a top-level key of the payload).
-- Tool events from before V5 have no area key; filtering on the old values leaves them and every other row untouched.

UPDATE schaffbar.tool
SET area = CASE area WHEN 'HOLZ' THEN 'WOOD' WHEN 'METALL' THEN 'METAL' WHEN 'KREATIV' THEN 'CREATIVE' END
WHERE area IN ('HOLZ', 'METALL', 'KREATIV');

UPDATE schaffbar.outbox_event
SET payload = jsonb_set(payload, '{area}',
        to_jsonb(CASE payload ->> 'area' WHEN 'HOLZ' THEN 'WOOD' WHEN 'METALL' THEN 'METAL' WHEN 'KREATIV' THEN 'CREATIVE' END))
WHERE aggregate_type = 'TOOL'
  AND payload ->> 'area' IN ('HOLZ', 'METALL', 'KREATIV');
