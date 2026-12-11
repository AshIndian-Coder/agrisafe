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
        String blockchainTxHash
) {}