package com.agro.trace.consumer.dto;

import java.time.Instant;

public record ProductVerificationResponse(
        String verificationStatus,
        String productName,
        String manufacturer,
        Instant manufacturedAt,
        String qualityStatus,
        boolean traceabilityComplete,
        boolean retailerReceived,
        boolean recalled,
        String reason,
        int traceEventCount,
        /**
         * On-chain anchoring state:
         * {@code ANCHORED} — a confirmed transaction exists on Polygon Amoy,
         * {@code QUEUED} — the anchor is waiting for a retry,
         * {@code NOT_ANCHORED} — no anchor yet,
         * {@code DISABLED} — on-chain anchoring is switched off.
         */
        String blockchainStatus,
        /** Transaction hash of the anchor, when there is one. */
        String blockchainTxHash,
        /** Farmer who grew the origin lot. */
        String farmName,
        /** State the farm lot originated from. */
        String farmState,
        /** Bundle this item belongs to, when resolved through an item QR. */
        String bundleId,
        /** Production batch (manufacturer lot) behind the bundle. */
        String batchId,
        /** Every farm origin merged into the batch, as "Farm · State". */
        java.util.List<String> originPlaces,
        /** Manufacturing date (production lot date, else lot creation). */
        Instant manufacturingDate,
        /** Best-before date derived from the product category shelf life. */
        Instant expiryDate,
        /** Share of passed quality tests across the lot's packages (0-100). */
        Double purityPercent
) {}