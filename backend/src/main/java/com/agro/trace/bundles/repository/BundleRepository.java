package com.agro.trace.bundles.repository;

import com.agro.trace.bundles.domain.Bundle;
import com.agro.trace.common.domain.LotStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BundleRepository extends JpaRepository<Bundle, Long> {
    Optional<Bundle> findByBundleId(String bundleId);
    Optional<Bundle> findByQrId(String qrId);
    Optional<Bundle> findByItemQrId(String itemQrId);
    List<Bundle> findByManufacturerLotId(String manufacturerLotId);
    List<Bundle> findByCurrentCustodianUuid(String custodianUuid);
    List<Bundle> findByRetailerUuid(String retailerUuid);

    /** Bundles a carrier is responsible for right now (assigned or in hand). */
    List<Bundle> findByCurrentCustodianUuidAndStatusInOrderByCreatedAtDesc(
            String custodianUuid, java.util.Collection<LotStatus> statuses);

    /** Workload of a carrier, used to assign the least-loaded supplier. */
    long countByCurrentCustodianUuidAndStatusIn(
            String custodianUuid, java.util.Collection<LotStatus> statuses);

    /**
     * The distributor desk.
     *
     * <ul>
     *   <li>{@link LotStatus#BUNDLED} — bundles the manufacturer has released
     *       and that are waiting for a distributor to take custody;</li>
     *   <li>bundles this distributor already holds.</li>
     * </ul>
     *
     * Querying only by {@code currentCustodianUuid} would show nothing at all:
     * a fresh bundle's custodian is the manufacturer, so the distributor could
     * never pick one up.
     */
    @Query("""
            SELECT b FROM Bundle b
            WHERE b.active = true
              AND (b.status = :openStatus OR b.currentCustodianUuid = :custodianUuid)
            ORDER BY b.createdAt DESC
            """)
    List<Bundle> findDistributorDesk(@Param("custodianUuid") String custodianUuid,
                                     @Param("openStatus") LotStatus openStatus);

    /**
     * The retailer desk.
     *
     * <ul>
     *   <li>bundles a distributor has verified and released for retail;</li>
     *   <li>bundles this retailer has already taken in.</li>
     * </ul>
     */
    @Query("""
            SELECT b FROM Bundle b
            WHERE b.active = true
              AND (
                    (b.status = :atDistributor AND b.distributorVerified = true AND b.retailerReceived = false)
                 OR (b.status = com.agro.trace.common.domain.LotStatus.IN_TRANSIT AND b.currentCustodianUuid = :retailerUuid)
                 OR (b.retailerReceived = true AND b.currentCustodianUuid = :retailerUuid)
              )
            ORDER BY b.createdAt DESC
            """)
    List<Bundle> findRetailerDesk(@Param("retailerUuid") String retailerUuid,
                                  @Param("atDistributor") LotStatus atDistributor);
}