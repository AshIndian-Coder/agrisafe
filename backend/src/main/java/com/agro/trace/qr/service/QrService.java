package com.agro.trace.qr.service;

import com.agro.trace.common.domain.QrStatus;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.qr.domain.QrCredential;
import com.agro.trace.qr.domain.QrScanHistory;
import com.agro.trace.qr.repository.QrCredentialRepository;
import com.agro.trace.qr.repository.QrScanHistoryRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * The QR credential lifecycle.
 *
 * <p>One printed QR per object, forever: the qrId and its image never change.
 * Access is controlled by a staged <b>scan life</b> instead of a rotating
 * secret: each stage allows a fixed number of scans by a fixed set of roles
 * (carriers scan for free). A scanner who is not assigned to the QR at that
 * stage is reported to the government desk with their identity and location.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class QrService {

    private final QrCredentialRepository qrCredentialRepository;
    private final QrScanHistoryRepository qrScanHistoryRepository;
    private final QrIncidentService qrIncidentService;

    /**
     * The QR credential for an object, creating it on first use.
     *
     * <p>When an active credential already exists it is returned unchanged
     * (only its stage moves forward) - the label on the sack, can or bundle
     * never has to be reprinted.
     */
    @Transactional
    public String generateQr(String objectType, String objectId, String stage) {
        var existing = qrCredentialRepository
                .findFirstByObjectTypeAndObjectIdAndStatusOrderByIssuedAtAsc(
                        objectType, objectId, QrStatus.ACTIVE);
        if (existing.isPresent()) {
            QrCredential qr = existing.get();
            if (stage != null && !stage.equals(qr.getStage())) {
                qr.setStage(stage);
                qrCredentialRepository.save(qr);
            }
            return qr.getQrId();
        }

        String qrId = "QR-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();

        QrCredential qr = new QrCredential();
        qr.setQrId(qrId);
        qr.setObjectType(objectType);
        qr.setObjectId(objectId);
        qr.setStage(stage);
        qr.setStatus(QrStatus.ACTIVE);
        qr.setIssuedAt(Instant.now());

        qrCredentialRepository.save(qr);

        log.debug("QR generated: {} for {}:{}", qrId, objectType, objectId);
        return qrId;
    }

    /**
     * Moves the permanent QR's stage forward without touching its identity
     * or its scan allowance.
     */
    @Transactional
    public void advanceStage(String qrId, String stage) {
        if (qrId == null || stage == null) return;
        qrCredentialRepository.findByQrId(qrId).ifPresent(qr -> {
            qr.setStage(stage);
            qrCredentialRepository.save(qr);
        });
    }

    /**
     * Starts a new stage on the same printed QR: fresh allowance, fresh role
     * set. The label and its image never change.
     */
    @Transactional
    public void renewStage(String qrId, String stage, Integer scanLife,
                           String allowedRoles, String freeRoles) {
        if (qrId == null) return;
        QrCredential qr = getQrDetails(qrId);
        qr.setStage(stage);
        qr.setScanLife(scanLife);
        qr.setScanCount(0);
        qr.setAllowedScannerRoles(allowedRoles);
        qr.setFreeScannerRoles(freeRoles);
        qrCredentialRepository.save(qr);
    }

    /** Adds allowance to the current stage (a relay centre adds its own two). */
    @Transactional
    public void addScanLife(String qrId, int extra) {
        if (qrId == null) return;
        QrCredential qr = getQrDetails(qrId);
        if (qr.getScanLife() != null) {
            qr.setScanLife(qr.getScanLife() + extra);
            qrCredentialRepository.save(qr);
        }
    }

    /**
     * The item QR printed on a retail item is a static customer credential:
     * it is scanned any number of times until the product expires and is
     * never part of a handover.
     */
    private void requireNotStaticConsumerQr(QrCredential qr) {
        if ("BUNDLE_ITEM".equalsIgnoreCase(qr.getObjectType())) {
            throw new BusinessException(
                    "QR_STATIC_CONSUMER",
                    "This is the static customer QR on an item. It is never part of a handover.",
                    400
            );
        }
    }

    @Transactional
    public QrCredential consumeQr(String qrId, String consumedBy, BigDecimal latitude, BigDecimal longitude) {
        return consumeQr(qrId, consumedBy, latitude, longitude, null);
    }

    /**
     * Records a custody handover against a QR and spends one scan of the
     * stage's allowance.
     *
     * <p>The printed QR is never consumed: the same label stays on the object
     * for its whole life. A later scan is normal (it is the next custodian);
     * who may scan, and how often, is decided by the stage policy.
     */
    @Transactional
    public QrCredential consumeQr(String qrId, String consumedBy, BigDecimal latitude, BigDecimal longitude,
                                  String consumedByRole) {
        QrCredential qr = qrCredentialRepository.findByQrId(qrId)
                .orElseThrow(() -> new EntityNotFoundException("QR", qrId));

        requireNotStaticConsumerQr(qr);

        if (qr.getStatus() != QrStatus.ACTIVE) {
            throw new BusinessException("QR_INVALID_STATE",
                    "QR is not in active state. Current state: " + qr.getStatus(), 400);
        }

        if (qr.getExpiresAt() != null && qr.getExpiresAt().isBefore(Instant.now())) {
            qr.setStatus(QrStatus.EXPIRED);
            qrCredentialRepository.save(qr);
            throw new BusinessException("QR_EXPIRED", "QR has expired", 400);
        }

        // Who is allowed to scan this label at this stage? Carriers may scan
        // for free; anyone else spends the stage's scan life. A scanner who
        // is not assigned at all is reported to the government desk.
        boolean roleKnown = consumedByRole != null && !consumedByRole.isBlank();
        boolean freeScan = roleKnown && hasRole(qr.getFreeScannerRoles(), consumedByRole);
        boolean policySet = qr.getAllowedScannerRoles() != null && !qr.getAllowedScannerRoles().isBlank();
        boolean assigned = !roleKnown
                || freeScan
                || !policySet
                || hasRole(qr.getAllowedScannerRoles(), consumedByRole);
        if (!assigned) {
            qrIncidentService.reportUnauthorizedScan(qr, consumedBy, consumedByRole, latitude, longitude);
            throw new BusinessException("QR_NOT_ASSIGNED",
                    "This QR is not assigned to you. The scan has been reported to the government desk "
                            + "with its location.", 403);
        }
        if (!freeScan && qr.getScanLife() != null && qr.getScanCount() >= qr.getScanLife()) {
            throw new BusinessException("QR_SCAN_LIFE_OVER",
                    "This QR has no scans left for its current stage. The next handover renews it.", 400);
        }

        // Evidence of the handover: who scanned what, when and where.
        QrScanHistory scan = new QrScanHistory();
        scan.setQrId(qr.getQrId());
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

        if (!freeScan) {
            qr.setScanCount(qr.getScanCount() + 1);
        }
        qr.setConsumedAt(Instant.now());
        qr.setConsumedBy(consumedBy);
        qr.setConsumedLatitude(latitude);
        qr.setConsumedLongitude(longitude);

        qr = qrCredentialRepository.save(qr);
        log.info("QR handover: {} to {} (scan {}/{})", qrId, consumedBy,
                qr.getScanCount(), qr.getScanLife());
        return qr;
    }

    private boolean hasRole(String rolesCsv, String role) {
        if (rolesCsv == null || role == null) return false;
        for (String r : rolesCsv.split(",")) {
            if (r.trim().equalsIgnoreCase(role.trim())) return true;
        }
        return false;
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

    /** The first (origin) QR issued for an object at a stage, if any. */
    public String getOriginQrId(String objectType, String objectId, String stage) {
        return qrCredentialRepository
                .findFirstByObjectTypeAndObjectIdAndStageOrderByIssuedAtAsc(objectType, objectId, stage)
                .map(QrCredential::getQrId)
                .orElse(null);
    }

    /**
     * Report a rescan of a revoked/consumed legacy QR as a replay attempt.
     * Kept for credentials created before the scan-life model.
     */
    @Transactional
    public QrCredential reportRescan(String qrId, String attemptedBy, String attemptedRole,
                                     BigDecimal latitude, BigDecimal longitude) {
        QrCredential qr = qrCredentialRepository.findByQrId(qrId)
                .orElseThrow(() -> new EntityNotFoundException("QR", qrId));
        if (qr.getStatus() == QrStatus.CONSUMED) {
            qrIncidentService.reportReplay(qr, attemptedBy, attemptedRole, latitude, longitude, null);
            log.warn("QR rescan reported: {} attempted by {} ({})", qrId, attemptedBy, attemptedRole);
        } else {
            log.debug("Rescan check for non-consumed QR {} (status {})", qrId, qr.getStatus());
        }
        return qr;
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
