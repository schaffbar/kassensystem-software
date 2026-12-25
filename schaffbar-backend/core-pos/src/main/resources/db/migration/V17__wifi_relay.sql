-- WLAN relays as an aggregate of their own (issue #49, first step of #28): the table starts empty – the relays on the
-- tools (tool.wlan_relais_type, tool.ip_address) stay there and are not copied until the tool switches over (#28).
-- The IP address is unique among the relays (WR-3); the table is new, so no duplicates can block the constraint.

CREATE TABLE schaffbar.wifi_relay
(
    id UUID NOT NULL,
    type VARCHAR(255) NOT NULL,
    ip_address VARCHAR(255) NOT NULL UNIQUE,
    socket_name VARCHAR(255),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    CONSTRAINT pk_wifi_relay PRIMARY KEY (id)
);

GRANT ALL ON TABLE schaffbar.wifi_relay TO schadmin;
