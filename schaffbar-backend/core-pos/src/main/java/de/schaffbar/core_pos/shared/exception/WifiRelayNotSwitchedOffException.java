package de.schaffbar.core_pos.shared.exception;

import java.io.Serial;

import de.schaffbar.core_pos.shared.id.WifiRelayId;

public class WifiRelayNotSwitchedOffException extends BusinessRuleViolationException {

    @Serial
    private static final long serialVersionUID = 1L;

    private static final String MESSAGE = "WLAN relay [id: %s] did not confirm the off command – %s";

    public static final String CODE = "WIFI_RELAY_NOT_SWITCHED_OFF";

    private WifiRelayNotSwitchedOffException(WifiRelayId id, String consequence) {
        super(CODE, String.format(MESSAGE, id.getValue(), consequence));
    }

    // ------------------------------------------------------------------------
    // static factories

    public static WifiRelayNotSwitchedOffException switchOff(WifiRelayId id) {
        return new WifiRelayNotSwitchedOffException(id, "it was not switched off");
    }

    public static WifiRelayNotSwitchedOffException delete(WifiRelayId id) {
        return new WifiRelayNotSwitchedOffException(id, "it was not switched off and not deleted");
    }

}
