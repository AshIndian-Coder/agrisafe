package com.agro.trace.packages.repository;

import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.packages.domain.Package;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PackageRepository extends JpaRepository<Package, Long> {
    Optional<Package> findByPackageId(String packageId);
    java.util.List<Package> findByNodalCenterIdAndStatus(String nodalCenterId, LotStatus status);
    List<Package> findByLotId(String lotId);
    List<Package> findByCurrentCustodianUuid(String custodianUuid);
    List<Package> findByLotIdAndStatus(String lotId, String status);

    /** Packages currently held by a custodian, newest first. */
    Page<Package> findByCurrentCustodianUuidOrderByCreatedAtDesc(String custodianUuid, Pageable pageable);

    /** Healthy packages waiting at a nodal centre, oldest first (FIFO pickup). */
    Page<Package> findByStatusAndQuarantinedFalseAndRecalledFalseOrderByCreatedAtAsc(
            LotStatus status, Pageable pageable);

    /** Packages a given supplier may collect: assigned to them, or still unassigned. */
    @org.springframework.data.jpa.repository.Query("""
            SELECT p FROM Package p
            WHERE p.status = :status
              AND p.quarantined = false AND p.recalled = false
              AND (p.assignedSupplierUuid = :supplierUuid OR p.assignedSupplierUuid IS NULL)
            ORDER BY p.createdAt ASC
            """)
    Page<Package> findAvailableForSupplier(@org.springframework.data.repository.query.Param("status") LotStatus status,
                                             @org.springframework.data.repository.query.Param("supplierUuid") String supplierUuid,
                                             Pageable pageable);

    /** Packages assigned to a supplier and still waiting at a centre. */
    List<Package> findByAssignedSupplierUuidAndStatus(String assignedSupplierUuid, LotStatus status);

    /** Packages a supplier currently holds (load balancing). */
    List<Package> findByCurrentCustodianUuidAndStatus(String custodianUuid, LotStatus status);

    /** Every package packed at a nodal centre (Packed lots desk), newest first. */
    List<Package> findByNodalCenterIdNotNullOrderByCreatedAtDesc();

    /** Packages stopped at a centre: quarantined or holding a failed/held verdict. */
    @org.springframework.data.jpa.repository.Query("""
            SELECT p FROM Package p
            WHERE p.quarantined = true
               OR p.testingStatus IN ('FAILED', 'ON_HOLD')
            ORDER BY p.createdAt DESC
            """)
    List<Package> findBlocked();
}