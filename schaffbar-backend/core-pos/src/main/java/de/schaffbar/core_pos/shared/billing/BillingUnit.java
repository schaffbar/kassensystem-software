package de.schaffbar.core_pos.shared.billing;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;

// the length of one billed unit – the aggregate whose usage is billed chooses it (WU-7, TU-13)
@Getter
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public enum BillingUnit {

    HOUR(60), //
    SIX_MINUTES(6);

    private final long minutes;

}
