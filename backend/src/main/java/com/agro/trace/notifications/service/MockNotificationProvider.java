package com.agro.trace.notifications.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/**
 * Log-only provider used when real email is switched off
 * ({@code app.mail.enabled=false}). OTP codes are also written to the log by
 * {@code AuthService}, so a local demo can read them from the backend console.
 */
@Service
@ConditionalOnProperty(name = "app.mail.enabled", havingValue = "false", matchIfMissing = true)
@Slf4j
public class MockNotificationProvider implements NotificationProvider {

    public MockNotificationProvider(@Value("${agrisafe.loaded-env-file:none}") String envFile) {
        // Startup self-diagnosis: if real email was expected, either no .env
        // was found or MAIL_ENABLED is not true.
        log.warn("[MAIL] MOCK email active — NO mail will leave this machine and "
                + "OTP codes appear only in this log. Loaded .env: {} (working directory: {}). "
                + "Set MAIL_ENABLED=true plus the MAIL_* values, or AGRISAFE_ENV_FILE.",
                envFile, System.getProperty("user.dir"));
    }

    @Override
    public void sendSms(String mobileNumber, String message) {
        log.info("[MOCK SMS] To: {} | Message: {}", mobileNumber, message);
    }

    @Override
    public void sendEmail(String email, String subject, String body) {
        // Mock provider: nothing leaves the machine, so logging the full body
        // is safe and is the documented local-dev way to read OTP codes.
        log.info("[MOCK EMAIL] To: {} | Subject: {} | Body:\n{}", email, subject, body);
    }

    @Override
    public void sendPush(String deviceToken, String title, String body) {
        log.info("[MOCK PUSH] Device: {} | Title: {} | Body: {}", deviceToken, title, body);
    }
}
