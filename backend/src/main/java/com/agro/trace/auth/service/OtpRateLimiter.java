package com.agro.trace.auth.service;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory per-IP OTP send limiter (sliding hour window).
 *
 * <p>Per-email limits are enforced durably against the `email_otps` table in
 * {@link AuthService}. This limiter covers the orthogonal abuse case — one
 * source spraying OTPs across thousands of addresses — which a single
 * instance can track in memory. In a multi-instance deployment, move this
 * to Redis (same semantics: increment + expire per IP per hour).
 */
@Component
public class OtpRateLimiter {

    private final Map<String, Deque<Instant>> sendsByIp = new ConcurrentHashMap<>();

    /**
     * Records a send attempt for {@code ip} and returns false when the cap
     * for the trailing hour is already reached.
     */
    public synchronized boolean tryAcquire(String ip, int maxPerHour) {
        if (ip == null || ip.isBlank() || maxPerHour <= 0) {
            return true;
        }
        Instant cutoff = Instant.now().minus(1, ChronoUnit.HOURS);
        Deque<Instant> sends = sendsByIp.computeIfAbsent(ip, k -> new ArrayDeque<>());
        while (!sends.isEmpty() && sends.peekFirst().isBefore(cutoff)) {
            sends.pollFirst();
        }
        if (sends.size() >= maxPerHour) {
            return false;
        }
        sends.addLast(Instant.now());
        return true;
    }
}
