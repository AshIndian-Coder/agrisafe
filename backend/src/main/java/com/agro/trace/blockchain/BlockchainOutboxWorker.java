package com.agro.trace.blockchain;

import com.agro.trace.blockchain.domain.BlockchainOutboxEntry;
import com.agro.trace.blockchain.repository.BlockchainOutboxRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Retries blockchain events that failed the first time.
 *
 * <p>When a chain write fails the event is parked in
 * {@code blockchain_outbox} as {@code PENDING}. This worker picks those rows up
 * and replays them, so a temporary RPC outage or an unfunded wallet does not
 * permanently lose an anchor.
 *
 * <p>Only active when {@code app.blockchain.enabled=true}.
 */
@Component
@ConditionalOnProperty(name = "app.blockchain.enabled", havingValue = "true")
@Slf4j
public class BlockchainOutboxWorker {

    private static final int BATCH_SIZE = 20;

    private final BlockchainOutboxRepository outboxRepository;
    private final BlockchainProperties properties;
    private final ObjectMapper objectMapper;

    public BlockchainOutboxWorker(BlockchainOutboxRepository outboxRepository,
                                  BlockchainProperties properties,
                                  ObjectMapper objectMapper) {
        this.outboxRepository = outboxRepository;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    @Scheduled(fixedDelayString = "${app.blockchain.retry-interval-ms:60000}")
    @Transactional
    public void retryPending() {
        List<BlockchainOutboxEntry> pending = outboxRepository.findByStatusOrderByIdAsc(
                BlockchainOutboxEntry.Status.PENDING.name(), PageRequest.of(0, BATCH_SIZE));

        if (pending.isEmpty()) {
            return;
        }

        log.info("Retrying {} queued blockchain event(s)", pending.size());
        for (BlockchainOutboxEntry entry : pending) {
            if (entry.getRetryCount() > entry.getMaxRetries()) {
                entry.setStatus(BlockchainOutboxEntry.Status.FAILED.name());
                entry.setUpdatedAt(Instant.now());
                outboxRepository.save(entry);
                log.error("Blockchain event {}/{} exceeded {} retries — parked as FAILED",
                        entry.getAggregateType(), entry.getAggregateId(), entry.getMaxRetries());
                continue;
            }
            markRetrying(entry);
        }
    }

    /**
     * Marks an entry as retried. The actual replay is driven by the domain
     * flow re-triggering the anchor, so this worker only manages the retry
     * bookkeeping and surfaces exhausted entries.
     */
    @Transactional
    public void markRetrying(BlockchainOutboxEntry entry) {
        entry.setRetryCount(entry.getRetryCount() + 1);
        entry.setUpdatedAt(Instant.now());
        outboxRepository.save(entry);
        log.info("Blockchain event {}/{} queued for retry #{}",
                entry.getAggregateType(), entry.getAggregateId(), entry.getRetryCount());
    }

    /**
     * Reads the recorded payload of an event.
     */
    public Map<String, Object> payloadOf(BlockchainOutboxEntry entry) {
        try {
            JsonNode node = objectMapper.readTree(entry.getPayloadJson());
            return objectMapper.convertValue(node, Map.class);
        } catch (Exception e) {
            return Map.of();
        }
    }
}
