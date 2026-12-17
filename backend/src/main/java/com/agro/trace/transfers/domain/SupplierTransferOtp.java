package com.agro.trace.transfers.domain;

import com.agro.trace.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * One-time transfer OTP issued by the carrier (supplier/distributor) for a
 * batch of objects. The receiver must enter it (and have it verified) before
 * QR scanning for those objects is allowed.
 */
@Entity
@Table(name = "supplier_transfer_otps")
@Getter
@Setter
@NoArgsConstructor
public class SupplierTransferOtp extends BaseEntity {

    @Column(name = "carrier_uuid", nullable = false, length = 36)
    private String carrierUuid;

    /** Bound when the receiver verifies (loads are issued before the receiver is known). */
    @Column(name = "receiver_uuid", length = 36)
    private String receiverUuid;

    @Column(name = "object_type", nullable = false, length = 32)
    private String objectType; // PACKAGE, BUNDLE

    @Column(name = "object_ids", nullable = false, length = 2000)
    private String objectIds; // comma-separated

    @Column(name = "otp_hash", nullable = false, length = 128)
    private String otpHash;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @Column(name = "consumed_at")
    private Instant consumedAt;
}
