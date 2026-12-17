package com.agro.trace.qr.dto;

import com.agro.trace.qr.domain.QrCredential;

import java.time.Instant;

/**
 * Public view of a QR credential, including the current stage's scan-life
 * policy so the holder's screen can show how many scans are left.
 */
public record QrCredentialResponse(
        String qrId,
        String objectType,
        String objectId,
        String stage,
        String status,
        Instant issuedAt,
        Instant expiresAt,
        Instant consumedAt,
        String consumedBy,
        String previousQrId,
        String nextQrId,
        Integer scanLife,
        int scanCount,
        String allowedScannerRoles,
        String freeScannerRoles
) {
    public static QrCredentialResponse from(QrCredential qr) {
        return new QrCredentialResponse(
                qr.getQrId(),
                qr.getObjectType(),
                qr.getObjectId(),
                qr.getStage(),
                qr.getStatus() != null ? qr.getStatus().name() : null,
                qr.getIssuedAt(),
                qr.getExpiresAt(),
                qr.getConsumedAt(),
                qr.getConsumedBy(),
                qr.getPreviousQrId(),
                qr.getNextQrId(),
                qr.getScanLife(),
                qr.getScanCount(),
                qr.getAllowedScannerRoles(),
                qr.getFreeScannerRoles());
    }
}
