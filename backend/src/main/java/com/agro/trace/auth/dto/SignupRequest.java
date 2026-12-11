package com.agro.trace.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SignupRequest(
    @NotBlank(message = "Email is required")
    @Email(message = "Must be a valid email")
    String email,

    @NotBlank(message = "Name is required")
    String name,

    @NotBlank(message = "User type is required")
    String userType,

    @NotBlank(message = "PIN is required")
    @Size(min = 6, max = 6, message = "PIN must be 6 digits")
    @Pattern(regexp = "\\d{6}", message = "PIN must be 6 digits")
    String pin,

    /**
     * The 6-digit code emailed to this address (POST /auth/otp/send-signup,
     * then /auth/otp/verify-signup). Signup is rejected unless the email was
     * verified with this exact code and it has not expired.
     */
    @NotBlank(message = "OTP is required")
    @Size(min = 6, max = 6, message = "OTP must be 6 digits")
    @Pattern(regexp = "\\d{6}", message = "OTP must be 6 digits")
    String otp
) {
    /** Compatibility constructor for internal/test callers. */
    public SignupRequest(String email, String name, String userType, String pin) {
        this(email, name, userType, pin, null);
    }
}
