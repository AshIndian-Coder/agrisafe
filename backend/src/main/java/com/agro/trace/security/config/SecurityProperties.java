package com.agro.trace.security.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "app.security")
public class SecurityProperties {
    private String pinHashType = "ARGON2ID";
    private int pinAttemptLimit = 5;
    private int pinLockoutDurationMinutes = 30;
    private int otpLength = 6;
    private int otpExpirationMinutes = 10;

    /** @deprecated replaced by otpMaxPerHour + otpCooldownSeconds; kept for config compat. */
    @Deprecated
    private int otpRateLimitPerMobile = 3;

    /** @deprecated replaced by otpMaxPerHour; kept for config compat. */
    @Deprecated
    private int otpRateLimitWindowMinutes = 60;

    /** Max OTP codes issued per email+purpose per hour. Generous enough for
     *  legitimate retries; the anti-abuse controls are the cooldown below
     *  and the per-IP cap. */
    private int otpMaxPerHour = 10;

    /** Minimum seconds between two codes for the same email+purpose. */
    private int otpCooldownSeconds = 30;

    /** Max OTP sends per source IP per hour (in-memory, single instance).
     *  In a multi-instance deployment this belongs in Redis. */
    private int otpMaxPerIpPerHour = 30;

    /**
     * When true, /auth/login additionally requires a fresh email-verification
     * token from the OTP step. Default false: the PIN (Argon2id + lockout) is
     * the credential, so an email outage can never lock every user out.
     * Enable once a dedicated transactional mail provider is configured.
     */
    private boolean loginRequireOtp = false;
}