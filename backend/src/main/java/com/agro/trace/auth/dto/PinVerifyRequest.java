package com.agro.trace.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * Confirms the signed-in user's 6-digit PIN before a sensitive action.
 * The PIN is verified against the stored hash; it is never echoed back.
 */
public record PinVerifyRequest(
        @NotBlank(message = "PIN is required")
        @Pattern(regexp = "\\d{6}", message = "PIN must be 6 digits")
        String pin
) {}
