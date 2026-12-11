package com.agro.trace.qr.dto;

import com.agro.trace.qr.domain.QrCredential;

import java.time.Instant;

/**
 * Public view of a QR credential.
 *
 * <p>Deliberately omits {@code dynamicSecret}: that value is the HMAC key for
 * the rotating code and must never leave the backend.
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
        String nextQrId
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
                qr.getNextQrId());
    }
}
