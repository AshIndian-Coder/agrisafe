package com.agro.trace.users.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePinRequest(
        @NotBlank(message = "Current PIN is required")
        String currentPin,

        @NotBlank(message = "New PIN is required")
        @Size(min = 6, max = 6, message = "PIN must be 6 digits")
        String newPin
) {}
