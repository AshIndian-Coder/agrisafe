package com.agro.trace.blockchain.repository;

import com.agro.trace.blockchain.domain.BlockchainOutboxEntry;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BlockchainOutboxRepository extends JpaRepository<BlockchainOutboxEntry, Long> {

    Optional<BlockchainOutboxEntry> findByBlockchainTxHash(String blockchainTxHash);

    Optional<BlockchainOutboxEntry> findFirstByEventTypeAndAggregateTypeAndAggregateIdOrderByIdDesc(
            String eventType, String aggregateType, String aggregateId);

    List<BlockchainOutboxEntry> findByStatusOrderByIdAsc(String status, Pageable pageable);

    List<BlockchainOutboxEntry> findByEventTypeAndAggregateTypeAndAggregateIdOrderByIdAsc(
            String eventType, String aggregateType, String aggregateId);
}
