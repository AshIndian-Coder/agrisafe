package com.agro.trace.notifications.service;

import lombok.extern.slf4j.Slf4j;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Real email delivery over SMTP ({@code spring.mail.*}, driven by the
 * {@code MAIL_*} env vars).
 *
 * <p>Active only when {@code app.mail.enabled=true}
 * ({@code MAIL_ENABLED=true}); otherwise {@link MockNotificationProvider}
 * serves instead and no mail leaves the machine.
 *
 * <p>If the SMTP account is unreachable or rejects the login, the failure is
 * logged and the message is written to the backend log as a fallback, so the
 * signup/login demo never hard-fails because of a mail misconfiguration.
 */
@Service
@ConditionalOnProperty(name = "app.mail.enabled", havingValue = "true")
@Slf4j
public class SmtpNotificationProvider implements NotificationProvider {

    private static final int MAX_ATTEMPTS = 3;

    private final JavaMailSender mailSender;
    private final String from;
    private final String fromName;
    private final int dailyLimit;
    private final List<String> blockedDomains;

    /** Sends attempted today (reset at day rollover). 0 = unlimited. */
    private final AtomicInteger sentToday = new AtomicInteger();
    private volatile LocalDate sentTodayDate = LocalDate.now();

    public SmtpNotificationProvider(JavaMailSender mailSender,
                                    @Value("${app.mail.from:}") String from,
                                    @Value("${spring.mail.username:}") String username,
                                    @Value("${app.mail.from-name:AgriSafe}") String fromName,
                                    @Value("${app.mail.daily-limit:450}") int dailyLimit,
                                    @Value("${spring.mail.host:}") String mailHost,
                                    @Value("${app.mail.blocked-domains:}") String blockedDomains,
                                    @Value("${agrisafe.loaded-env-file:none}") String envFile) {
        this.mailSender = mailSender;
        this.from = (from != null && !from.isBlank()) ? from : username;
        this.fromName = (fromName != null && !fromName.isBlank()) ? fromName : null;
        this.dailyLimit = dailyLimit;
        this.blockedDomains = Arrays.stream(blockedDomains.split(","))
                .map(String::trim)
                .filter(domain -> !domain.isEmpty())
                .map(domain -> domain.toLowerCase(Locale.ROOT))
                .toList();
        // Startup self-diagnosis: makes the active mail mode unmissable in
        // any console (IDE run window, terminal, log file).
        log.info("[MAIL] Real SMTP active — host={} from='{} <{}>' daily-limit={} env={}",
                mailHost, this.fromName, this.from, dailyLimit, envFile);
    }

    @Override
    public void sendSms(String mobileNumber, String message) {
        log.info("[SMS not wired] To: {} | Message: {}", mobileNumber, message);
    }

    /**
     * Asynchronous delivery with bounded retries. Provider quotas are real
     * (consumer Gmail caps at ~500 recipients/day): the daily counter acts
     * as a circuit breaker so the account reputation/quota is never burned
     * silently — once tripped, sends fail fast into the log fallback and an
     * ERROR is logged for operators. Raise MAIL_DAILY_LIMIT (or set 0 for
     * unlimited) when moving to a transactional provider (SES/Resend/...).
     */
    @Async("mailExecutor")
    @Override
    public void sendEmail(String email, String subject, String body) {
        if (isBlockedRecipient(email)) {
            // Reserved/test domains (RFC 2606, QA fixtures) always bounce and
            // every bounce hurts the SMTP account's reputation. Log instead.
            log.info("[EMAIL SKIPPED] '{}' to {} is a test/reserved domain — not sent. Body:\n{}",
                    subject, email, body);
            return;
        }
        if (!tryConsumeDailyQuota()) {
            log.error("[EMAIL] Daily send limit ({}) reached — '{}' to {} NOT sent. "
                    + "Raise MAIL_DAILY_LIMIT or switch provider. Body:\n{}", dailyLimit, subject, email, body);
            return;
        }
        Exception lastError = null;
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                MimeMessage message = mailSender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
                if (from != null && !from.isBlank()) {
                    // Display name is cosmetic ("AgriSafe <you@gmail.com>"); the
                    // underlying address must still be the authenticated account.
                    helper.setFrom(from, fromName);
                }
                helper.setTo(email);
                helper.setSubject(subject);
                helper.setText(body);
                mailSender.send(message);
                log.info("[EMAIL] Sent '{}' to {} (attempt {})", subject, email, attempt);
                return;
            } catch (MailException | MessagingException | java.io.UnsupportedEncodingException e) {
                lastError = e;
                log.warn("[EMAIL] Attempt {}/{} to {} failed: {}", attempt, MAX_ATTEMPTS, email, e.getMessage());
                if (attempt < MAX_ATTEMPTS) {
                    sleepQuietly(attempt * 1000L);
                }
            }
        }
        log.warn("[EMAIL FALLBACK] Could not send '{}' to {} after {} attempts ({}). "
                + "Falling back to the log so the demo keeps working:\n{}",
                subject, email, MAX_ATTEMPTS, lastError == null ? "unknown" : lastError.getMessage(), body);
    }

    private boolean isBlockedRecipient(String email) {
        if (email == null) {
            return false;
        }
        int at = email.lastIndexOf('@');
        if (at < 0 || at == email.length() - 1) {
            return false;
        }
        String domain = email.substring(at + 1).toLowerCase(Locale.ROOT).trim();
        for (String blocked : blockedDomains) {
            if (blocked.startsWith(".")) {
                if (domain.endsWith(blocked)) {
                    return true;
                }
            } else if (domain.equals(blocked) || domain.endsWith("." + blocked)) {
                return true;
            }
        }
        return false;
    }

    private boolean tryConsumeDailyQuota() {
        LocalDate today = LocalDate.now();
        if (!today.equals(sentTodayDate)) {
            sentTodayDate = today;
            sentToday.set(0);
        }
        if (dailyLimit <= 0) {
            return true;
        }
        return sentToday.incrementAndGet() <= dailyLimit;
    }

    private void sleepQuietly(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    @Override
    public void sendPush(String deviceToken, String title, String body) {
        log.info("[PUSH not wired] Device: {} | Title: {} | Body: {}", deviceToken, title, body);
    }
}
