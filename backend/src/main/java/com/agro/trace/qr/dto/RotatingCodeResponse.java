package com.agro.trace.qr.dto;

/**
 * One time-window of a QR's rotating code.
 *
 * <p>The printed QR image never changes; the code below it rotates every
 * {@code windowSeconds}. {@code windowEndsAt} is an epoch-millisecond
 * timestamp so a client can align its countdown to the server clock instead
 * of trusting the device clock.
 */
public record RotatingCodeResponse(
        String qrId,
        String code,
        long windowSeconds,
        long windowEndsAt,
        String status
) {
}
