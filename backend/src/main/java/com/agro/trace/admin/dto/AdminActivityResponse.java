package com.agro.trace.admin.dto;

import java.math.BigDecimal;
import java.time.Instant;

/** One action by one participant, as the admin console lists it. */
public record AdminActivityResponse(
        String eventId,
        String action,
        String actorName,
        String actorRole,
        String objectType,
        String objectId,
        Instant occurredAt,
        String locationName,
        BigDecimal latitude,
        BigDecimal longitude
) {}
