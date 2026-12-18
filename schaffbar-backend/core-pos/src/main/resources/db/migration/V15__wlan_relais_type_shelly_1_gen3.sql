-- The WLAN relay type SHELLY_PRO is replaced by SHELLY_1_GEN3 (issue #30): the workshop runs Shelly 1 Gen3 relays and
-- has no Shelly Pro; both speak the same RPC API, so the switch box gets the same commands. There is no production yet,
-- so the old data is rewritten instead of kept: the tools and the stored tool events (TOOL_WLAN_RELAIS_SET, the older
-- TOOL_CREATED and TOOL_WLAN_RELAIS_UPDATED carry wlanRelaisType as a top-level key of the payload). Filtering on the old
-- value leaves every other row untouched. A tool still holding SHELLY_PRO could not be loaded (@Enumerated(STRING)).

UPDATE schaffbar.tool
SET wlan_relais_type = 'SHELLY_1_GEN3'
WHERE wlan_relais_type = 'SHELLY_PRO';

UPDATE schaffbar.outbox_event
SET payload = jsonb_set(payload, '{wlanRelaisType}', to_jsonb('SHELLY_1_GEN3'::text))
WHERE aggregate_type = 'TOOL'
  AND payload ->> 'wlanRelaisType' = 'SHELLY_PRO';
