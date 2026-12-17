package com.agro.trace.agents.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** Summary of one collecting-agent load, with every lot line in it. */
public record TripSummaryResponse(
        Long tripId,
        String agentUuid,
        String agentName,
        String nodalCenterId,
        BigDecimal capacityKg,
        BigDecimal totalKg,
        String status,
        boolean otpVerified,
        Instant otpVerifiedAt,
        Instant otpExpiresAt,
        Instant createdAt,
        Instant deliveredAt,
        List<TripLotLine> accepted,
        List<TripLotLine> rejected
) {
    /** One lot row in a load (or in the rejected section of the report). */
    public record TripLotLine(
            String lotId,
            String farmerName,
            String farmName,
            BigDecimal quantity,
            String unit,
            BigDecimal quantityKg,
            String status,
            Instant dateTime,
            String location,
            String reason
    ) {}
}
