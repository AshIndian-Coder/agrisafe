package com.agro.trace.qr.service;

import com.agro.trace.common.domain.QrStatus;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.qr.domain.QrCredential;
import com.agro.trace.qr.domain.QrScanHistory;
import com.agro.trace.qr.dto.RotatingCodeResponse;
import com.agro.trace.qr.repository.QrCredentialRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

import com.agro.trace.qr.repository.QrScanHistoryRepository;

@Service
@RequiredArgsConstructor
@Slf4j
public class QrService {
    /** The printed QR never changes; the code derived from it rotates every two seconds. */
    private static final long ROTATION_INTERVAL_SECONDS = 2L;
    /** Accept two windows either side for clock skew and scan latency. */
    private static final long ROTATION_TOLERANCE_WINDOWS = 2L;
    private static final String HMAC_ALGORITHM = "HmacSHA256";

    private final QrCredentialRepository qrCredentialRepository;
    private final QrScanHistoryRepository qrScanHistoryRepository;
    private final QrIncidentService qrIncidentService;

    @Transactional
    public String generateQr(String objectType, String objectId, String stage) {
        String qrId = "QR-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();

        QrCredential qr = new QrCredential();
        qr.setQrId(qrId);
        qr.setObjectType(objectType);
        qr.setObjectId(objectId);
        qr.setStage(stage);
        qr.setStatus(QrStatus.ACTIVE);
        qr.setIssuedAt(Instant.now());
        qr.setDynamicSecret(UUID.randomUUID().toString());

        qrCredentialRepository.save(qr);

        log.debug("QR generated: {} for {}:{}", qrId, objectType, objectId);
        return qrId;
    }

    public String getCurrentRotatingCode(String qrId) {
        return currentRotatingCode(qrId).code();
    }

    /**
     * The code for the current time window plus its expiry, so clients can
     * align their countdown with the server clock.
     */
    public RotatingCodeResponse currentRotatingCode(String qrId) {

        QrCredential qr = getQrDetails(qrId);

        if (qr.getStatus() != QrStatus.ACTIVE) {
            throw new BusinessException(
                    "QR_INVALID_STATE",
                    "QR is not active. Status: " + qr.getStatus(),
                    400
            );
        }

        long timeWindow =
                Instant.now().getEpochSecond()
                        / ROTATION_INTERVAL_SECONDS;

        long windowEndsAtSeconds =
                (timeWindow + 1) * ROTATION_INTERVAL_SECONDS;

        return new RotatingCodeResponse(
                qr.getQrId(),
                generateCode(qr, timeWindow),
                ROTATION_INTERVAL_SECONDS,
                windowEndsAtSeconds * 1000L,
                qr.getStatus().name()
        );
    }

    private String generateCode(QrCredential qr, long timeWindow) {

        String payload = qr.getQrId() + ":" + timeWindow;

        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);

            SecretKeySpec secretKey = new SecretKeySpec(
                    qr.getDynamicSecret().getBytes(StandardCharsets.UTF_8),
                    HMAC_ALGORITHM
            );

            mac.init(secretKey);

            byte[] digest = mac.doFinal(
                    payload.getBytes(StandardCharsets.UTF_8)
            );

            String encoded = Base64.getUrlEncoder()
                    .withoutPadding()
                    .encodeToString(digest);

            return encoded
                    .replace("-", "")
                    .replace("_", "")
                    .substring(0, 6)
                    .toUpperCase();

        } catch (Exception e) {
            throw new IllegalStateException(
                    "Unable to generate rotating QR code",
                    e
            );
        }
    }

    private boolean isValidRotatingCode(
            QrCredential qr,
            String suppliedCode
    ) {

        long currentWindow =
                Instant.now().getEpochSecond()
                        / ROTATION_INTERVAL_SECONDS;

        byte[] supplied = suppliedCode.getBytes(StandardCharsets.UTF_8);

        for (long offset = -ROTATION_TOLERANCE_WINDOWS; offset <= ROTATION_TOLERANCE_WINDOWS; offset++) {
            String candidate = generateCode(qr, currentWindow + offset);
            if (MessageDigest.isEqual(candidate.getBytes(StandardCharsets.UTF_8), supplied)) {
                return true;
            }
        }
        return false;
    }

    private String hashCode(String value) {

        try {
            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    value.getBytes(StandardCharsets.UTF_8)
            );

            StringBuilder result = new StringBuilder();

            for (byte b : hash) {
                result.append(String.format("%02x", b));
            }

            return result.toString();

        } catch (Exception e) {
            throw new IllegalStateException(
                    "Unable to hash rotating QR code",
                    e
            );
        }
    }

    @Transactional
    public QrCredential consumeQr(String qrId, String consumedBy, BigDecimal latitude, BigDecimal longitude) {
        return consumeQr(qrId, consumedBy, latitude, longitude, null, null);
    }

    /**
     * Consumes a QR, optionally verifying the rotating code first.
     *
     * <p>When {@code rotatingCode} is supplied it must match the current
     * time window (with tolerance for clock skew); a wrong code is reported
     * as an incident and rejected. When it is absent the physical QR alone is
     * accepted, which keeps older clients working. Callers that collected the
     * code from the holder's screen should always pass it.
     */
    @Transactional
    public QrCredential consumeQr(String qrId, String consumedBy, BigDecimal latitude, BigDecimal longitude,
                                  String rotatingCode, String consumedByRole) {
        QrCredential qr = qrCredentialRepository.findByQrId(qrId)
                .orElseThrow(() -> new EntityNotFoundException("QR", qrId));

        if (qr.getStatus() != QrStatus.ACTIVE) {
            // Create anomaly flag for replay attempt
            if (qr.getStatus() == QrStatus.CONSUMED) {
                log.warn("QR replay attempt detected! QR: {} already consumed by {}", qrId, qr.getConsumedBy());
                // Own transaction: the rejection below rolls this one back otherwise.
                qrIncidentService.reportReplay(qr, consumedBy, consumedByRole, latitude, longitude,
                        rotatingCode != null ? hashCode(rotatingCode) : null);
                throw new BusinessException("QR_ALREADY_CONSUMED",
                        "QR has already been consumed. This incident has been logged.", 409);
            }
            throw new BusinessException("QR_INVALID_STATE",
                    "QR is not in active state. Current state: " + qr.getStatus(), 400);
        }

        if (qr.getExpiresAt() != null && qr.getExpiresAt().isBefore(Instant.now())) {
            qr.setStatus(QrStatus.EXPIRED);
            qrCredentialRepository.save(qr);
            throw new BusinessException("QR_EXPIRED", "QR has expired", 400);
        }

        boolean codeSupplied = rotatingCode != null && !rotatingCode.isBlank();
        if (codeSupplied && !isValidRotatingCode(qr, rotatingCode)) {
            qrIncidentService.reportInvalidCode(qr, consumedBy, consumedByRole, latitude, longitude);
            throw new BusinessException("QR_CODE_INVALID",
                    "Rotating QR code is invalid or expired.", 409);
        }

        // Evidence of the handover: who scanned what, when and where.
        QrScanHistory scan = new QrScanHistory();
        scan.setQrId(qr.getQrId());
        scan.setRotatingCodeHash(codeSupplied
                ? hashCode(rotatingCode)
                : hashCode("STATIC:" + qr.getQrId()));
        scan.setScanTimestamp(Instant.now());
        scan.setScannedByUuid(consumedBy);
        scan.setScannedByRole(consumedByRole);
        scan.setLatitude(latitude);
        scan.setLongitude(longitude);
        scan.setStage(qr.getStage());
        scan.setObjectType(qr.getObjectType());
        scan.setObjectId(qr.getObjectId());
        scan.setResult("SUCCESS");
        qrScanHistoryRepository.save(scan);

        qr.setStatus(QrStatus.CONSUMED);
        qr.setConsumedAt(Instant.now());
        qr.setConsumedBy(consumedBy);
        qr.setConsumedLatitude(latitude);
        qr.setConsumedLongitude(longitude);

        qr = qrCredentialRepository.save(qr);
        log.info("QR consumed: {} by {} (rotating code {})", qrId, consumedBy,
                codeSupplied ? "verified" : "not supplied");
        return qr;
    }
    @Transactional
    public QrCredential verifyAndConsumeRotatingQr(
            String qrId,
            String rotatingCode,
            String consumedBy,
            String consumedByRole,
            BigDecimal latitude,
            BigDecimal longitude
    ) {

        QrCredential qr = qrCredentialRepository
                .findByQrId(qrId)
                .orElseThrow(
                        () -> new EntityNotFoundException("QR", qrId)
                );

        // Replay attempt
        if (qr.getStatus() == QrStatus.CONSUMED) {

            qrIncidentService.reportReplay(qr, consumedBy, consumedByRole, latitude, longitude,
                    hashCode(rotatingCode));

            throw new BusinessException(
                    "QR_ALREADY_CONSUMED",
                    "QR has already been consumed. Replay attempt has been flagged.",
                    409
            );
        }

        if (qr.getStatus() != QrStatus.ACTIVE) {
            throw new BusinessException(
                    "QR_INVALID_STATE",
                    "QR is not active. Current state: " + qr.getStatus(),
                    400
            );
        }

        if (rotatingCode == null || rotatingCode.isBlank()) {
            throw new BusinessException(
                    "ROTATING_CODE_REQUIRED",
                    "Rotating QR code is required.",
                    400
            );
        }

        if (!isValidRotatingCode(qr, rotatingCode)) {

            qrIncidentService.reportInvalidCode(qr, consumedBy, consumedByRole, latitude, longitude);

            throw new BusinessException(
                    "QR_CODE_INVALID",
                    "Rotating QR code is invalid or expired.",
                    409
            );
        }

        // Freeze evidence of the successful scan
        QrScanHistory scan = new QrScanHistory();

        scan.setQrId(qr.getQrId());
        scan.setRotatingCodeHash(hashCode(rotatingCode));
        scan.setScanTimestamp(Instant.now());
        scan.setScannedByUuid(consumedBy);
        scan.setScannedByRole(consumedByRole);
        scan.setLatitude(latitude);
        scan.setLongitude(longitude);
        scan.setStage(qr.getStage());
        scan.setObjectType(qr.getObjectType());
        scan.setObjectId(qr.getObjectId());
        scan.setResult("SUCCESS");

        qrScanHistoryRepository.save(scan);

        // Consume the physical QR
        qr.setStatus(QrStatus.CONSUMED);
        qr.setConsumedAt(Instant.now());
        qr.setConsumedBy(consumedBy);
        qr.setConsumedLatitude(latitude);
        qr.setConsumedLongitude(longitude);

        return qrCredentialRepository.save(qr);
    }

    public QrCredential validateQrStatus(String qrId) {
        QrCredential qr = qrCredentialRepository.findByQrId(qrId)
                .orElseThrow(() -> new EntityNotFoundException("QR", qrId));

        if (qr.getStatus() != QrStatus.ACTIVE) {
            throw new BusinessException("QR_INVALID_STATE",
                    "QR is not active. Status: " + qr.getStatus(), 400);
        }
        return qr;
    }

    public QrCredential getQrDetails(String qrId) {
        return qrCredentialRepository.findByQrId(qrId)
                .orElseThrow(() -> new EntityNotFoundException("QR", qrId));
    }

    @Transactional
    public void revokeQr(String qrId) {
        QrCredential qr = qrCredentialRepository.findByQrId(qrId)
                .orElseThrow(() -> new EntityNotFoundException("QR", qrId));
        qr.setStatus(QrStatus.REVOKED);
        qrCredentialRepository.save(qr);
        log.warn("QR revoked: {}", qrId);
    }
}