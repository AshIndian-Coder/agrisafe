package com.agro.trace.blockchain;

import com.agro.trace.blockchain.domain.BlockchainOutboxEntry;
import com.agro.trace.blockchain.repository.BlockchainOutboxRepository;
import com.agro.trace.common.domain.ActionType;
import com.agro.trace.traceability.service.TraceEventService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Single entry point the domain services use to anchor an event on-chain.
 *
 * <p>Responsibilities:
 * <ol>
 *   <li>compute the canonical data hash of the event;</li>
 *   <li>hand the event to the {@link BlockchainGateway};</li>
 *   <li>persist the transaction reference so the UI can show
 *       "Anchored on Polygon Amoy";</li>
 *   <li>never let a chain problem break the product flow — failures are parked
 *       in the {@code blockchain_outbox} and retried by
 *       {@link BlockchainOutboxWorker}.</li>
 * </ol>
 *
 * <p>Set {@code app.blockchain.fail-on-error=true} to make chain failures
 * abort the surrounding business transaction instead.
 */
@Service
@Slf4j
public class BlockchainAnchorService {

    private final BlockchainGateway gateway;
    private final BlockchainOutboxRepository outboxRepository;
    private final BlockchainProperties properties;
    private final TraceEventService traceEventService;
    private final ObjectMapper objectMapper;
    private final com.agro.trace.admin.service.SystemSettingsService systemSettings;

    public BlockchainAnchorService(
            BlockchainGateway gateway,
            BlockchainOutboxRepository outboxRepository,
            BlockchainProperties properties,
            TraceEventService traceEventService,
            ObjectMapper objectMapper,
            com.agro.trace.admin.service.SystemSettingsService systemSettings) {
        this.gateway = gateway;
        this.outboxRepository = outboxRepository;
        this.properties = properties;
        this.traceEventService = traceEventService;
        this.objectMapper = objectMapper;
        this.systemSettings = systemSettings;
    }

    /**
     * Anchors an event. Never throws unless {@code app.blockchain.fail-on-error}
     * is enabled.
     *
     * @param eventType     the chain event kind
     * @param aggregateType domain aggregate, e.g. {@code LOT}
     * @param aggregateId   domain aggregate id, e.g. {@code LOT-AB12CD34}
     * @param actorUuid     who triggered the event, for the trace log
     * @param payload       the fields that make up the hash
     * @param operation     a lambda performing the actual chain call
     * @return the transaction reference, or {@code null} when the event was queued
     */
    @Transactional
    public BlockchainTransactionReference anchor(
            BlockchainOutboxEntry.EventType eventType,
            String aggregateType,
            String aggregateId,
            String actorUuid,
            Map<String, Object> payload,
            ChainOperation operation) {

        // Admin switch: off means database + email verification only. Nothing
        // is sent to the gateway and nothing is queued as if it had failed.
        if (!systemSettings.isBlockchainAnchoringEnabled()) {
            log.debug("Blockchain anchoring is off; skipping {} for {}", eventType, aggregateId);
            return null;
        }

        String dataHash = hash(payload);
        String payloadJson = toJson(payload, dataHash);

        try {
            BlockchainTransactionReference ref = operation.execute(dataHash);

            if (ref == null) {
                queue(eventType, aggregateType, aggregateId, actorUuid, payloadJson, dataHash,
                        "Gateway returned no transaction reference");
                return null;
            }

            recordConfirmed(eventType, aggregateType, aggregateId, payloadJson, dataHash, ref);

            traceEventService.recordEvent(
                    ActionType.BLOCKCHAIN_EVENT_CONFIRMED,
                    aggregateType, aggregateId,
                    actorUuid, "SYSTEM",
                    null, "BLOCKCHAIN_CONFIRMED",
                    null, null, null,
                    "{\"txHash\":\"" + nullSafe(ref.transactionHash()) + "\",\"network\":\""
                            + nullSafe(ref.network()) + "\",\"dataHash\":\"" + dataHash + "\"}");

            return ref;

        } catch (RuntimeException e) {
            if (properties.isFailOnError()) {
                throw e;
            }
            queue(eventType, aggregateType, aggregateId, actorUuid, payloadJson, dataHash, e.getMessage());
            return null;
        }
    }

    /**
     * The transaction hash to store on the domain entity, or {@code null}
     * when the event was not really written to a public chain (mock mode or
     * a queued retry). Keeping this null is what makes the UI honest about
     * what is actually anchored.
     */
    public String chainRef(BlockchainTransactionReference ref) {
        if (ref == null || ref.transactionHash() == null) {
            return null;
        }
        if ("MOCK".equalsIgnoreCase(ref.network())) {
            return null;
        }
        return ref.transactionHash();
    }

    /** Whether the reference points at a real public network. */
    public boolean isAnchored(BlockchainTransactionReference ref) {
        return chainRef(ref) != null;
    }

    // ─────────────────────────────────────────────────────────────────────
    // Convenience wrappers for the domain events
    // ─────────────────────────────────────────────────────────────────────

    public BlockchainTransactionReference anchorLotCreated(String lotId, String farmerUuid,
                                                           Map<String, Object> payload) {
        return anchor(BlockchainOutboxEntry.EventType.LOT_CREATED,
                BlockchainChainIndex.AGGREGATE_LOT, lotId, farmerUuid, payload,
                hash -> gateway.recordLotCreated(lotId, farmerUuid, hash));
    }

    public BlockchainTransactionReference anchorCustodyTransfer(String aggregateType, String aggregateId,
                                                                String actorUuid, String fromCustodian,
                                                                String toCustodian, Map<String, Object> payload) {
        return anchor(BlockchainOutboxEntry.EventType.CUSTODY_TRANSFER,
                aggregateType, aggregateId, actorUuid, payload,
                hash -> gateway.recordCustodyTransfer(aggregateId, fromCustodian, toCustodian, hash));
    }

    public BlockchainTransactionReference anchorLotMerged(String manufacturerLotId, String actorUuid,
                                                         String[] inputLotIds, Map<String, Object> payload) {
        return anchor(BlockchainOutboxEntry.EventType.LOT_MERGED,
                BlockchainChainIndex.AGGREGATE_MANUFACTURER_LOT, manufacturerLotId, actorUuid, payload,
                hash -> gateway.recordLotMerged(manufacturerLotId, inputLotIds, hash));
    }

    public BlockchainTransactionReference anchorBundleCreated(String bundleId, String manufacturerLotId,
                                                              String actorUuid, Map<String, Object> payload) {
        return anchor(BlockchainOutboxEntry.EventType.BUNDLE_CREATED,
                BlockchainChainIndex.AGGREGATE_BUNDLE, bundleId, actorUuid, payload,
                hash -> gateway.recordBundleCreated(bundleId, manufacturerLotId, hash));
    }

    public BlockchainTransactionReference anchorRetailerReceipt(String bundleId, String retailerUuid,
                                                               Map<String, Object> payload) {
        return anchor(BlockchainOutboxEntry.EventType.RETAILER_RECEIPT,
                BlockchainChainIndex.AGGREGATE_BUNDLE, bundleId, retailerUuid, payload,
                hash -> gateway.recordRetailerReceipt(bundleId, retailerUuid, hash));
    }

    public BlockchainTransactionReference anchorTestResult(String testRecordId, String packageId,
                                                           String actorUuid, String result,
                                                           Map<String, Object> payload) {
        // The aggregate is the PACKAGE, not the test record — that is the id
        // the contract's authority inspection is anchored against, and it is
        // the id the chain index resolves later.
        return anchor(BlockchainOutboxEntry.EventType.TEST_RESULT,
                BlockchainChainIndex.AGGREGATE_PACKAGE, packageId, actorUuid, payload,
                hash -> gateway.recordTestHash(testRecordId, result, hash));
    }

    public BlockchainTransactionReference anchorFlag(String flagId, String flagType, String actorUuid,
                                                     Map<String, Object> payload) {
        return anchor(BlockchainOutboxEntry.EventType.FLAG,
                "FLAG", flagId, actorUuid, payload,
                hash -> gateway.recordFlag(flagId, flagType, hash));
    }

    public BlockchainTransactionReference anchorQuarantine(String entityId, String reason, String actorUuid,
                                                           Map<String, Object> payload) {
        return anchor(BlockchainOutboxEntry.EventType.QUARANTINE,
                "QUARANTINE", entityId, actorUuid, payload,
                hash -> gateway.recordQuarantine(entityId, reason, hash));
    }

    private void recordConfirmed(BlockchainOutboxEntry.EventType eventType, String aggregateType,
                                 String aggregateId, String payloadJson, String dataHash,
                                 BlockchainTransactionReference ref) {
        BlockchainOutboxEntry entry = outboxRepository
                .findFirstByEventTypeAndAggregateTypeAndAggregateIdOrderByIdDesc(
                        eventType.name(), aggregateType, aggregateId)
                .orElseGet(() -> {
                    BlockchainOutboxEntry fresh = new BlockchainOutboxEntry();
                    fresh.setEventType(eventType.name());
                    fresh.setAggregateType(aggregateType);
                    fresh.setAggregateId(aggregateId);
                    fresh.setMaxRetries(properties.getMaxRetries());
                    return fresh;
                });

        entry.setPayloadJson(payloadJson);
        entry.setStatus(BlockchainOutboxEntry.Status.CONFIRMED.name());
        // Only a real network reference is recorded as a transaction hash —
        // the mock gateway produces a fake one that must never be presented
        // as an on-chain proof.
        entry.setBlockchainTxHash(isRealNetwork(ref) ? ref.transactionHash() : null);
        // NOTE: `blockchain_ref` is owned by BlockchainChainIndex — it holds
        // the numeric id the contract assigned (request id, batch id, …),
        // which is what maps a domain id onto the contract's uint256 ids.
        // Writing the block number here would destroy that mapping.
        entry.setLastError(null);
        entry.setUpdatedAt(Instant.now());
        outboxRepository.save(entry);
    }

    /** Whether the reference points at a real public network (not the mock). */
    private boolean isRealNetwork(BlockchainTransactionReference ref) {
        return ref != null
                && ref.network() != null
                && !"MOCK".equalsIgnoreCase(ref.network());
    }

    private void queue(BlockchainOutboxEntry.EventType eventType, String aggregateType, String aggregateId,
                       String actorUuid, String payloadJson, String dataHash, String error) {
        BlockchainOutboxEntry entry = outboxRepository
                .findFirstByEventTypeAndAggregateTypeAndAggregateIdOrderByIdDesc(
                        eventType.name(), aggregateType, aggregateId)
                .orElseGet(() -> {
                    BlockchainOutboxEntry fresh = new BlockchainOutboxEntry();
                    fresh.setEventType(eventType.name());
                    fresh.setAggregateType(aggregateType);
                    fresh.setAggregateId(aggregateId);
                    fresh.setMaxRetries(properties.getMaxRetries());
                    return fresh;
                });

        entry.setPayloadJson(payloadJson);
        entry.setStatus(BlockchainOutboxEntry.Status.PENDING.name());
        entry.setLastError(error == null ? "unknown error" : error);
        entry.setRetryCount(entry.getRetryCount() + 1);
        entry.setUpdatedAt(Instant.now());
        outboxRepository.save(entry);

        log.warn("Blockchain event {} for {}/{} was queued for retry: {}",
                eventType, aggregateType, aggregateId, error);

        try {
            traceEventService.recordEvent(
                    ActionType.BLOCKCHAIN_EVENT_QUEUED,
                    aggregateType, aggregateId,
                    actorUuid, "SYSTEM",
                    null, "BLOCKCHAIN_QUEUED",
                    null, null, null,
                    "{\"dataHash\":\"" + dataHash + "\",\"error\":\"" + nullSafe(error) + "\"}");
        } catch (RuntimeException e) {
            log.debug("Could not record the queued blockchain trace event: {}", e.getMessage());
        }
    }

    /**
     * Canonical SHA-256 of the event payload. The same fields always produce
     * the same hash, so the anchor can be re-verified later.
     */
    public static String hash(Map<String, Object> payload) {
        try {
            StringBuilder canonical = new StringBuilder();
            new java.util.TreeMap<>(payload).forEach((key, value) -> {
                canonical.append(key).append('=')
                        .append(value == null ? "" : String.valueOf(value))
                        .append(';');
            });
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(
                    digest.digest(canonical.toString().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }

    private String toJson(Map<String, Object> payload, String dataHash) {
        Map<String, Object> enriched = new LinkedHashMap<>(payload);
        enriched.put("dataHash", dataHash);
        try {
            return objectMapper.writeValueAsString(enriched);
        } catch (Exception e) {
            return "{\"dataHash\":\"" + dataHash + "\"}";
        }
    }

    private String nullSafe(String value) {
        return value == null ? "" : value.replace('"', '\'');
    }

    /** A chain operation that receives the computed data hash. */
    @FunctionalInterface
    public interface ChainOperation {
        BlockchainTransactionReference execute(String dataHash);
    }
}
