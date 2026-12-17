package com.agro.trace.lots.repository;

import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.lots.domain.Lot;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LotRepository extends JpaRepository<Lot, Long> {
    Optional<Lot> findByLotId(String lotId);
    Optional<Lot> findByUuid(String uuid);
    Page<Lot> findByFarmerUuidOrderByCreatedAtDesc(String farmerUuid, Pageable pageable);
    Page<Lot> findByCurrentCustodianUuidOrderByCreatedAtDesc(String custodianUuid, Pageable pageable);
    List<Lot> findByStatus(LotStatus status);
    List<Lot> findByFarmerUuid(String farmerUuid);
    boolean existsByLotId(String lotId);

    /**
     * The collection desk for a collecting agent.
     *
     * Two kinds of lots belong here:
     * <ul>
     *   <li>open lots in {@link LotStatus#CREATED} — a farmer has published them
     *       and any collecting agent can pick them up;</li>
     *   <li>lots the agent already holds (current custodian) — collected or
     *       further down the pipeline.</li>
     * </ul>
     *
     * Querying only by {@code currentCustodianUuid} would hide freshly created
     * lots forever, because a new lot's custodian is the farmer until somebody
     * accepts it.
     */
    @Query(value = """
            SELECT l FROM Lot l
            WHERE l.active = true
              AND (l.status = :openStatus OR l.currentCustodianUuid = :agentUuid)
            ORDER BY l.createdAt DESC
            """,
            countQuery = """
            SELECT COUNT(l) FROM Lot l
            WHERE l.active = true
              AND (l.status = :openStatus OR l.currentCustodianUuid = :agentUuid)
            """)
    Page<Lot> findCollectionDeskLots(@Param("agentUuid") String agentUuid,
                                     @Param("openStatus") LotStatus openStatus,
                                     Pageable pageable);

    List<Lot> findByAssignedCenterIdAndStatus(String assignedCenterId, LotStatus status);
    List<Lot> findByAssignedAgentUuidAndStatus(String assignedAgentUuid, LotStatus status);

    /** Every lot that travelled in one collecting-agent load. */
    List<Lot> findByTripIdOrderByAcceptedAtAsc(Long tripId);

    /** Lots an agent rejected at pickup (load report, rejected section). */
    List<Lot> findByRejectedByOrderByRejectedAtAsc(String rejectedBy);
}