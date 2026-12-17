package com.agro.trace.bundles.dto;

import com.agro.trace.common.domain.LotStatus;
import java.math.BigDecimal;
import java.time.Instant;

public record BundleResponse(
        String bundleId,
        String manufacturerLotId,
        String bundleType,
        BigDecimal quantity,
        String unit,
        LotStatus status,
        String currentCustodianUuid,
        String currentCustodianRole,
        String qrId,
        /**
         * The QR printed on every item inside the bundle. Items carry copies
         * of the bundle QR, so scanning any item resolves to this bundle.
         */
        String itemQrId,
        boolean recalled,
        boolean quarantined,
        boolean retailerReceived,
        boolean distributorVerified,
        /** Destination the carrying supplier must deliver to, if already fixed. */
        String nextDestinationUuid,
        String nextDestinationRole,
        String notes,
        Instant createdAt
) {}