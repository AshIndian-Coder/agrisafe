package com.agro.trace.packages.dto;

import com.agro.trace.common.domain.LotStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * A lot that has been packed at a nodal centre, with every child package
 * (and its QR) generated from it. Packages point back at this lot id.
 */
public record PackedLotResponse(
        String lotId,
        LotStatus status,
        BigDecimal quantity,
        String unit,
        String assignedCenterId,
        Instant createdAt,
        List<PackageResponse> packages
) {}
