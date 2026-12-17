package com.agro.trace.consumer.dto;

import java.time.Instant;

/**
 * A customer-safe step of the journey. The raw trace event carries the actor
 * (name, role), exact GPS coordinates and a street address; none of that is
 * exposed publicly. Only what happened and when.
 */
public record PublicTraceStep(
        String action,
        Instant occurredAt
) {}
