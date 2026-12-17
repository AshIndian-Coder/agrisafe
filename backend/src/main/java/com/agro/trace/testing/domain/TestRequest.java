package com.agro.trace.testing.domain;

import com.agro.trace.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * A work-order for the testing bench: a package waiting at a nodal centre.
 * Completed when a verdict is recorded.
 */
@Entity
@Table(name = "test_requests")
@Getter
@Setter
@NoArgsConstructor
public class TestRequest extends BaseEntity {

    @Column(name = "package_id", nullable = false, length = 64)
    private String packageId;

    @Column(name = "nodal_center_id", length = 64)
    private String nodalCenterId;

    /** PENDING or COMPLETED. */
    @Column(name = "status", nullable = false, length = 20)
    private String status = "PENDING";

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt = Instant.now();

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "requested_by", length = 36)
    private String requestedBy;

    @Column(name = "completed_by", length = 36)
    private String completedBy;
}
