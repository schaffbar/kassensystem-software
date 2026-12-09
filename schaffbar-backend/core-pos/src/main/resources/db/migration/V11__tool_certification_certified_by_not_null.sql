-- Every certification is given by an instructor of the tool (TC-8), so the column is required – like the entity, the
-- view, the API response and the payload of TOOL_CERTIFICATION_CREATED. It can still name a deleted customer (TC-9).
-- Checked before: the local database had no certification without certified_by (09.12.2026); the workshop server is
-- checked before the deploy – a row without one makes this migration fail and the backend does not start.

ALTER TABLE schaffbar.tool_certification ALTER COLUMN certified_by SET NOT NULL;
