package de.schaffbar.core_pos.shared.exception;

import java.io.Serial;

import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

public class WifiRelayIpAddressAlreadyUsedException extends BusinessRuleViolationException {

    @Serial
    private static final long serialVersionUID = 1L;

    private static final String MESSAGE = "IP address '%s' is already used by WLAN relay [id: %s]";

    public static final String CODE = "WIFI_RELAY_IP_ADDRESS_ALREADY_USED";

    public WifiRelayIpAddressAlreadyUsedException(IpAddress ipAddress, WifiRelayId wifiRelayId) {
        super(CODE, String.format(MESSAGE, ipAddress.getValue(), wifiRelayId.getValue()));
    }

}
