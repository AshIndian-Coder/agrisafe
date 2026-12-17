package com.agro.trace.qr.service;

import com.agro.trace.common.domain.FlagSeverity;
import com.agro.trace.fraud.service.ChainContainmentService;
import com.agro.trace.fraud.service.FlagService;
import com.agro.trace.qr.domain.QrCredential;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Persists QR fraud incidents in their own transaction.
 *
 * <p>The scan that triggered the incident is rejected by throwing, which rolls
 * its transaction back. Writing the flag and quarantine here means the report
 * and the chain stop survive that rollback.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class QrIncidentService {

    private final FlagService flagService;
    private final ChainContainmentService chainContainmentService;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void reportReplay(QrCredential qr, String attemptedBy, String attemptedRole,
                             BigDecimal latitude, BigDecimal longitude, String attemptedCodeHash) {
        String evidence = String.format(
                "{\"qrId\":\"%s\",\"objectType\":\"%s\",\"objectId\":\"%s\","
                        + "\"previousConsumer\":\"%s\",\"previousConsumedAt\":\"%s\","
                        + "\"attemptedBy\":\"%s\",\"attemptedRole\":\"%s\",\"attemptedAt\":\"%s\","
                        + "\"attemptedLatitude\":\"%s\",\"attemptedLongitude\":\"%s\","
                        + "\"attemptedCodeHash\":\"%s\"}",
                qr.getQrId(), qr.getObjectType(), qr.getObjectId(),
                qr.getConsumedBy(), qr.getConsumedAt(),
                attemptedBy, attemptedRole, Instant.now(),
                latitude, longitude, attemptedCodeHash);

        flagService.createFlag(
                "QR_REPLAY_ATTEMPT",
                FlagSeverity.CRITICAL,
                "QR",
                qr.getQrId(),
                attemptedBy,
                "QR already consumed by " + qr.getConsumedBy() + "; reused by " + attemptedBy
                        + ". Chain branch quarantined.",
                evidence);

        // An identical retry from the same custodian is a duplicate request,
        // not a second party presenting the same physical code.
        if (!attemptedBy.equals(qr.getConsumedBy())) {
            chainContainmentService.quarantine(qr.getObjectType(), qr.getObjectId(),
                    attemptedBy, "QR replay attempt: " + qr.getQrId());
        }
    }

    /**
     * Someone scanned a QR that is not assigned to them. The government desk
     * gets the person, the role, the exact location and the time, and the
     * affected branch is quarantined.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void reportUnauthorizedScan(QrCredential qr, String attemptedBy, String attemptedRole,
                                       BigDecimal latitude, BigDecimal longitude) {
        String evidence = String.format(
                "{\"qrId\":\"%s\",\"objectType\":\"%s\",\"objectId\":\"%s\","
                        + "\"attemptedBy\":\"%s\",\"attemptedRole\":\"%s\",\"attemptedAt\":\"%s\","
                        + "\"latitude\":\"%s\",\"longitude\":\"%s\","
                        + "\"allowedRoles\":\"%s\"}",
                qr.getQrId(), qr.getObjectType(), qr.getObjectId(),
                attemptedBy, attemptedRole, Instant.now(), latitude, longitude,
                qr.getAllowedScannerRoles() != null ? qr.getAllowedScannerRoles() : "");

        flagService.createFlag(
                "QR_UNAUTHORIZED_SCAN",
                FlagSeverity.CRITICAL,
                "QR",
                qr.getQrId(),
                attemptedBy,
                "QR for " + qr.getObjectType() + " " + qr.getObjectId() + " scanned by " + attemptedBy
                        + " (" + attemptedRole + ") who is not assigned to it. Branch quarantined.",
                evidence);

        try {
            chainContainmentService.quarantine(qr.getObjectType(), qr.getObjectId(),
                    attemptedBy, "Unauthorized QR scan: " + qr.getQrId());
        } catch (Exception e) {
            log.warn("Could not quarantine {} {} after unauthorized scan: {}",
                    qr.getObjectType(), qr.getObjectId(), e.getMessage());
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void reportInvalidCode(QrCredential qr, String attemptedBy, String attemptedRole,
                                  BigDecimal latitude, BigDecimal longitude) {
        flagService.createFlag(
                "QR_INVALID_ROTATING_CODE",
                FlagSeverity.HIGH,
                "QR",
                qr.getQrId(),
                attemptedBy,
                "Invalid rotating QR credential presented by " + attemptedBy,
                String.format(
                        "{\"qrId\":\"%s\",\"attemptedBy\":\"%s\",\"attemptedRole\":\"%s\","
                                + "\"attemptedAt\":\"%s\",\"latitude\":\"%s\",\"longitude\":\"%s\"}",
                        qr.getQrId(), attemptedBy, attemptedRole, Instant.now(), latitude, longitude));
    }
}
