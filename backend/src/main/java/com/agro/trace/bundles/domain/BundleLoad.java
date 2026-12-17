package com.agro.trace.bundles.domain;

import com.agro.trace.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/**
 * A carrier's load: several bundles moved together under one load QR and one
 * transfer OTP. The custody of each bundle is still recorded individually.
 */
@Entity
@Table(name = "bundle_loads")
@Getter
@Setter
@NoArgsConstructor
public class BundleLoad extends BaseEntity {

    @Column(name = "load_id", unique = true, nullable = false, length = 64)
    private String loadId;

    @Column(name = "qr_id", length = 64)
    private String qrId;

    /** SUPPLIER_TO_DISTRIBUTOR or DISTRIBUTOR_TO_RETAILER. */
    @Column(name = "leg", nullable = false, length = 32)
    private String leg;

    /** OPEN, IN_TRANSIT, CARRIER_RECEIVED, IN_TRANSIT_TO_RETAILER, RECEIVED, CANCELLED. */
    @Column(name = "status", nullable = false, length = 32)
    private String status = "OPEN";

    @Column(name = "created_by_uuid", length = 36)
    private String createdByUuid;

    @Column(name = "carrier_uuid", length = 36)
    private String carrierUuid;

    @Column(name = "receiver_uuid", length = 36)
    private String receiverUuid;

    @Column(name = "receiver_role", length = 32)
    private String receiverRole;

    @Column(name = "total_bundles", nullable = false)
    private int totalBundles;

    @Column(name = "capacity_kg", precision = 12, scale = 3)
    private BigDecimal capacityKg;

    @Column(name = "notes", length = 500)
    private String notes;
}
