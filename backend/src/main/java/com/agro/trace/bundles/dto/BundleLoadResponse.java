package com.agro.trace.bundles.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** A bundle load with the bundles it carries. */
public record BundleLoadResponse(
        String loadId,
        String qrId,
        String leg,
        String status,
        String createdByUuid,
        String carrierUuid,
        String receiverUuid,
        String receiverRole,
        int totalBundles,
        BigDecimal capacityKg,
        Instant createdAt,
        List<BundleResponse> bundles
) {}
