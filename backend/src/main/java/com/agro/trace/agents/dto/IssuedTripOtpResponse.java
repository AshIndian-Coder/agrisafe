package com.agro.trace.agents.dto;

import java.time.Instant;

/** A freshly issued unified load OTP (shown once, to the agent only). */
public record IssuedTripOtpResponse(
        Long tripId,
        String otp,
        Instant expiresAt
) {}
