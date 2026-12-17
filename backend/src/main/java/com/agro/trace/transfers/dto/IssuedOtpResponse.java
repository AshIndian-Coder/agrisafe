package com.agro.trace.transfers.dto;

import java.time.Instant;

/** A freshly issued code plus the person expected to verify it. */
public record IssuedOtpResponse(
        String otp,
        Instant expiresAt,
        String receiverName,
        String receiverEmail,
        String receiverRole
) {}
