package com.agro.trace.consumer.dto;

import java.time.Instant;

/**
 * One item a customer can scan. Deliberately carries no participant names,
 * no coordinates and no internal package ids - only what is printed on a pack.
 */
public record PublicItemResponse(
        /** Static item QR shared by every unit of the bundle. */
        String itemQrId,
        String productName,
        /** Production batch the bundle belongs to. */
        String batchId,
        Instant manufacturingDate,
        Instant expiryDate
) {}
