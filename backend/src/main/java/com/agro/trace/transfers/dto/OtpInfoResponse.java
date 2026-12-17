package com.agro.trace.transfers.dto;

import java.time.Instant;

/**
 * Who sent a transfer code and who is meant to verify it - shown to both
 * sides so people know each other by name at the handover. Never contains
 * the code itself.
 */
public record OtpInfoResponse(
        String objectId,
        String carrierName,
        String carrierEmail,
        String carrierRole,
        String receiverName,
        String receiverEmail,
        String receiverRole,
        boolean verified,
        Instant issuedAt,
        Instant expiresAt
) {}
