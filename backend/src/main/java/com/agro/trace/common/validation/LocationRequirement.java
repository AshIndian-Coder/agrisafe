package com.agro.trace.common.validation;

import com.agro.trace.common.exception.BusinessException;

import java.math.BigDecimal;

/**
 * Custody actions are only trusted when the acting device reports where it is.
 * Every handoff records the location of the party performing it, so both sides
 * of a transfer end up on the same audit trail.
 */
public final class LocationRequirement {

    private LocationRequirement() {
    }

    public static void require(BigDecimal latitude, BigDecimal longitude, String action) {
        if (latitude == null || longitude == null) {
            throw new BusinessException(
                    "LOCATION_REQUIRED",
                    "Location is required to " + action + ". Turn on location access and try again.",
                    400);
        }
    }
}
