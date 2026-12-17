package com.agro.trace.packages.dto;

import com.agro.trace.common.domain.LotStatus;
import java.math.BigDecimal;
import java.time.Instant;

public record PackageResponse(
        String packageId,
        String lotId,
        BigDecimal quantity,
        String unit,
        String packageType,
        LotStatus status,
        String currentCustodianUuid,
        String currentCustodianRole,
        String qrId,
        String nodalCenterId,
        String relayDestinationId,
        String testingStatus,
        boolean quarantined,
        boolean recalled,
        String notes,
        Instant createdAt,
        /** Manufacturer plant this sub-lot is headed to. */
        String destinationManufacturerUuid,
        String destinationCity,
        /** Supplier assigned to carry this package onward. */
        String assignedSupplierUuid,
        /** Human-readable planned route from the current centre to the plant. */
        String routeSummary,
        /** True when the plant is within direct range (single chain, no relay). */
        boolean directDelivery
) {}