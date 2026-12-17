package com.agro.trace.transfers.service;

import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.transfers.domain.SupplierTransferOtp;
import com.agro.trace.transfers.repository.SupplierTransferOtpRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;

/**
 * Carrier transfer OTPs.
 *
 * <p>When a supplier (or distributor) is allotted lots/bundles/batches to
 * carry, the carrier receives a one-time 6-digit OTP covering those objects.
 * The receiver (manufacturer, nodal centre, distributor, retailer) must
 * enter and verify that OTP before QR scanning for the batch is allowed;
 * the receiving endpoints then require a recently verified OTP.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class TransferOtpService {

    private static final long OTP_TTL_MINUTES = 30;
    private static final long VERIFIED_WINDOW_MINUTES = 10;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SupplierTransferOtpRepository repository;

    public record IssuedOtp(String otp, Instant expiresAt) {}

    @Transactional
    public IssuedOtp createOtp(String carrierUuid, String receiverUuid, String objectType, List<String> objectIds) {
        String otp = String.format("%06d", RANDOM.nextInt(1_000_000));
        SupplierTransferOtp entry = new SupplierTransferOtp();
        entry.setCarrierUuid(carrierUuid);
        entry.setReceiverUuid(receiverUuid);
        entry.setObjectType(objectType);
        entry.setObjectIds(String.join(",", objectIds));
        entry.setOtpHash(hash(otp));
        entry.setExpiresAt(Instant.now().plusSeconds(OTP_TTL_MINUTES * 60));
        entry = repository.save(entry);

        // Latest code wins: an older unconsumed code covering the same object
        // must not stay valid in parallel.
        for (String objectId : objectIds) {
            for (var old : repository.findByObjectIdsContaining(objectId)) {
                if (old.getId().equals(entry.getId())) continue;
                if (old.getConsumedAt() != null) continue;
                if (!covers(old, objectId)) continue;
                old.setConsumedAt(Instant.now());
                repository.save(old);
            }
        }
        return new IssuedOtp(otp, entry.getExpiresAt());
    }

    /** Verify an OTP entered by the receiver. Marks it verified for 10 minutes. */
    @Transactional
    public void verifyOtp(String receiverUuid, String objectId, String otp) {
        if (otp == null || !otp.matches("\\d{6}")) {
            throw new BusinessException("OTP_INVALID", "Enter the 6-digit transfer OTP.", 400);
        }
        Instant now = Instant.now();
        byte[] suppliedHash = hash(otp).getBytes(StandardCharsets.UTF_8);
        // The carrier issues the OTP before knowing exactly which individual
        // receives (pool desks): possession of the code binds the receiver.
        var candidates = repository.findByObjectIdsContainingAndExpiresAtAfter(objectId, now);
        for (var entry : candidates) {
            if (entry.getConsumedAt() != null) continue;
            if (!covers(entry, objectId)) continue;
            if (MessageDigest.isEqual(entry.getOtpHash().getBytes(StandardCharsets.UTF_8), suppliedHash)) {
                entry.setReceiverUuid(receiverUuid);
                entry.setVerifiedAt(now);
                repository.save(entry);
                return;
            }
        }

        // Nothing matched among the still-valid codes. Tell an expired code
        // apart from a wrong one, so the receiver knows to ask for a reissue
        // instead of re-typing the same digits.
        boolean expiredMatch = repository.findByObjectIdsContaining(objectId).stream()
                .filter(entry -> covers(entry, objectId))
                .filter(entry -> entry.getExpiresAt() != null && !entry.getExpiresAt().isAfter(now))
                .anyMatch(entry -> MessageDigest.isEqual(
                        entry.getOtpHash().getBytes(StandardCharsets.UTF_8), suppliedHash));
        if (expiredMatch) {
            throw new BusinessException("OTP_EXPIRED",
                    "That OTP has expired. Ask the sender to issue a new one.", 400);
        }

        throw new BusinessException("OTP_INVALID",
                "That OTP does not match " + objectId
                        + ". Ask the sender for the code issued for this exact item.", 400);
    }

    /**
     * Guard used by receiving endpoints: a verified, unexpired OTP must exist
     * for this receiver + object, and it is spent by this handover.
     */
    @Transactional
    public void requireVerifiedOtp(String receiverUuid, String objectId) {
        requireVerifiedOtp(receiverUuid, objectId, false);
    }

    /**
     * @param keepForBatch true for a load code that legitimately gates several
     *                     receipts (the collecting agent's unified load OTP is
     *                     checked once per lot). Everything else is consumed.
     */
    @Transactional
    public void requireVerifiedOtp(String receiverUuid, String objectId, boolean keepForBatch) {
        Instant now = Instant.now();
        var candidates = repository.findByReceiverUuidAndExpiresAtAfter(receiverUuid, now);
        for (var entry : candidates) {
            if (entry.getConsumedAt() != null) continue;
            if (entry.getVerifiedAt() == null) continue;
            if (entry.getVerifiedAt().isBefore(now.minusSeconds(VERIFIED_WINDOW_MINUTES * 60))) continue;
            if (!covers(entry, objectId)) continue;
            entry.setVerifiedAt(now); // sliding window while the batch is scanned
            if (!keepForBatch) entry.setConsumedAt(now); // one handover, one use
            repository.save(entry);
            return;
        }
        throw new BusinessException("OTP_REQUIRED",
                "Enter and verify the carrier's transfer OTP before scanning this item.", 403);
    }

    /** Whether a code for this object was verified inside the active window. */
    public boolean isVerified(String objectId) {
        Instant now = Instant.now();
        return repository.findByObjectIdsContaining(objectId).stream()
                .filter(entry -> covers(entry, objectId))
                .anyMatch(entry -> entry.getVerifiedAt() != null
                        && entry.getVerifiedAt().isAfter(now.minusSeconds(VERIFIED_WINDOW_MINUTES * 60)));
    }

    /** Newest code issued for an object, for display in summaries. */
    public Optional<SupplierTransferOtp> latest(String objectId) {
        return repository.findByObjectIdsContaining(objectId).stream()
                .filter(entry -> covers(entry, objectId))
                .max(java.util.Comparator.comparing(SupplierTransferOtp::getId));
    }

    /**
     * Housekeeping: expired codes kept for a day (so a just-expired code can
     * still be explained to its user) are deleted instead of accumulating.
     */
    @Scheduled(fixedDelayString = "${app.transfers.otp-cleanup-interval-ms:3600000}")
    @Transactional
    public void cleanupExpiredOtps() {
        long removed = repository.deleteByExpiresAtBefore(Instant.now().minusSeconds(86400));
        if (removed > 0) log.info("Cleaned {} expired transfer OTP row(s)", removed);
    }

    private boolean covers(SupplierTransferOtp entry, String objectId) {
        if (objectId == null) return false;
        for (String id : entry.getObjectIds().split(",")) {
            if (id.trim().equals(objectId)) return true;
        }
        return false;
    }

    private String hash(String otp) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(otp.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
