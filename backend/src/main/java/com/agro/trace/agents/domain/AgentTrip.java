package com.agro.trace.agents.domain;

import com.agro.trace.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * One collecting-agent load ("trip"): every lot the agent picked up and
 * carries to a nodal centre in a single vehicle load. The load is handed
 * over under one unified OTP; the trip closes (DELIVERED) when the last
 * lot in it has been scan-received at the centre.
 */
@Entity
@Table(name = "agent_trips")
@Getter
@Setter
@NoArgsConstructor
public class AgentTrip extends BaseEntity {

    @Column(name = "agent_uuid", nullable = false, length = 36)
    private String agentUuid;

    @Column(name = "nodal_center_id", length = 64)
    private String nodalCenterId;

    @Column(name = "capacity_kg", nullable = false, precision = 12, scale = 3)
    private BigDecimal capacityKg = new BigDecimal("1000");

    @Column(name = "total_kg", nullable = false, precision = 12, scale = 3)
    private BigDecimal totalKg = BigDecimal.ZERO;

    /** OPEN while the agent is still collecting/carrying; DELIVERED once handed over. */
    @Column(name = "status", nullable = false, length = 16)
    private String status = "OPEN";

    @Column(name = "otp_hash", length = 128)
    private String otpHash;

    @Column(name = "otp_expires_at")
    private Instant otpExpiresAt;

    @Column(name = "otp_verified_by", length = 36)
    private String otpVerifiedBy;

    @Column(name = "otp_verified_at")
    private Instant otpVerifiedAt;

    @Column(name = "delivered_at")
    private Instant deliveredAt;
}
