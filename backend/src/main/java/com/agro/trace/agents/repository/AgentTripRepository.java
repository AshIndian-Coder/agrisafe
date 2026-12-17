package com.agro.trace.agents.repository;

import com.agro.trace.agents.domain.AgentTrip;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AgentTripRepository extends JpaRepository<AgentTrip, Long> {

    Optional<AgentTrip> findFirstByAgentUuidAndStatusOrderByCreatedAtDesc(String agentUuid, String status);

    List<AgentTrip> findByAgentUuidOrderByCreatedAtDesc(String agentUuid, Pageable pageable);

    /** Loads still being carried (lots accepted but not yet handed over). */
    List<AgentTrip> findByStatusOrderByCreatedAtDesc(String status);
}
