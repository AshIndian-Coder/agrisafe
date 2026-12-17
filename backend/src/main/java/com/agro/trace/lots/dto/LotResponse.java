package com.agro.trace.lots.dto;

import com.agro.trace.common.domain.LotStatus;
import java.math.BigDecimal;
import java.time.Instant;

public record LotResponse(
        String lotId,
        String farmerUuid,
        Long productId,
        Long varietyId,
        BigDecimal quantity,
        String unit,
        LotStatus status,
        BigDecimal originLatitude,
        BigDecimal originLongitude,
        String originAddress,
        BigDecimal estimatedValue,
        String currentCustodianUuid,
        String currentCustodianRole,
        String qrId,
        /** The farmer's original origin QR (consumed/locked after pickup). */
        String originQrId,
        String assignedCenterId,
        String assignedAgentUuid,
        Instant acceptedAt,
        Instant createdAt,
        Instant updatedAt,
        boolean recalled,
        String notes,
        /** The collecting-agent load this lot travels in (null on legacy lots). */
        Long tripId,
        /** Whether the load's unified OTP has been verified at the centre. */
        boolean tripOtpVerified,
        /** Manufacturer plant this lot is headed to (set at the first nodal centre). */
        String destinationManufacturerUuid,
        String destinationCity
) {}