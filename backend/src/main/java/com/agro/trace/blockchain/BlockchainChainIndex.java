package com.agro.trace.blockchain;

import com.agro.trace.blockchain.domain.BlockchainOutboxEntry;
import com.agro.trace.blockchain.repository.BlockchainOutboxRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigInteger;
import java.util.Optional;

/**
 * Translates between AgriSafe domain ids and the numeric ids the Polygon
 * Amoy contract uses.
 *
 * <p>The contract addresses everything by {@code uint256} — request ids, raw
 * batch ids, manufactured batch ids, retailer allocation ids. AgriSafe
 * addresses everything by a readable business id ({@code LOT-AB12CD34}).
 * Every confirmed chain write therefore stores the assigned numeric id in the
 * {@code blockchain_outbox} table, and this component reads it back.
 *
 * <p>Example: a farmer creates {@code LOT-AB12CD34} → {@code createRequest}
 * returns request id {@code 7}. Later, when the supplier takes custody, the
 * gateway needs request id {@code 7} — it is looked up here by
 * {@code (LOT_CREATED, LOT, LOT-AB12CD34)}.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class BlockchainChainIndex {

    /** Aggregate type used for the root farm lots. */
    public static final String AGGREGATE_LOT = "LOT";
    /** Aggregate type used for manufacturer production lots. */
    public static final String AGGREGATE_MANUFACTURER_LOT = "MANUFACTURER_LOT";
    /** Aggregate type used for bundles. */
    public static final String AGGREGATE_BUNDLE = "BUNDLE";
    /** Aggregate type used for packages. */
    public static final String AGGREGATE_PACKAGE = "PACKAGE";

    private final BlockchainOutboxRepository outboxRepository;
    private final ObjectMapper objectMapper;

    /**
     * Records the numeric id the contract assigned for a domain object.
     *
     * @param eventType    the chain event that produced the id
     * @param aggregateType domain aggregate, e.g. {@code LOT}
     * @param aggregateId   domain aggregate id, e.g. {@code LOT-AB12CD34}
     * @param chainId       the numeric id the contract returned
     * @param txHash        transaction hash, for traceability
     */
    @Transactional
    public void record(String eventType, String aggregateType, String aggregateId,
                       BigInteger chainId, String txHash) {
        BlockchainOutboxEntry entry = outboxRepository
                .findFirstByEventTypeAndAggregateTypeAndAggregateIdOrderByIdDesc(
                        eventType, aggregateType, aggregateId)
                .orElseGet(() -> {
                    BlockchainOutboxEntry fresh = new BlockchainOutboxEntry();
                    fresh.setEventType(eventType);
                    fresh.setAggregateType(aggregateType);
                    fresh.setAggregateId(aggregateId);
                    fresh.setPayloadJson("{}");
                    return fresh;
                });

        entry.setStatus(BlockchainOutboxEntry.Status.CONFIRMED.name());
        entry.setBlockchainTxHash(txHash);
        entry.setBlockchainRef(chainId != null ? chainId.toString() : null);
        entry.setUpdatedAt(java.time.Instant.now());
        outboxRepository.save(entry);
    }

    /**
     * Looks up the numeric id the contract assigned to a domain object.
     *
     * @return the chain id, or empty when the object has never been anchored
     */
    @Transactional(readOnly = true)
    public Optional<BigInteger> resolve(String eventType, String aggregateType, String aggregateId) {
        return outboxRepository
                .findFirstByEventTypeAndAggregateTypeAndAggregateIdOrderByIdDesc(
                        eventType, aggregateType, aggregateId)
                .map(BlockchainOutboxEntry::getBlockchainRef)
                .filter(ref -> ref != null && !ref.isBlank())
                .map(ref -> {
                    try {
                        return new BigInteger(ref);
                    } catch (NumberFormatException e) {
                        log.warn("Chain ref '{}' for {}/{} is not numeric", ref, aggregateType, aggregateId);
                        return null;
                    }
                });
    }

    /**
     * Resolves the request id (the contract's "raw material request") for a lot.
     */
    public Optional<BigInteger> resolveRequestId(String lotId) {
        return resolve(BlockchainOutboxEntry.EventType.LOT_CREATED.name(), AGGREGATE_LOT, lotId);
    }

    /**
     * Resolves the raw batch id for a lot — created when custody moved from
     * the farmer to the supplier.
     */
    public Optional<BigInteger> resolveRawBatchId(String lotId) {
        return resolve(BlockchainOutboxEntry.EventType.CUSTODY_TRANSFER.name(), AGGREGATE_LOT, lotId);
    }

    /**
     * Resolves the manufactured batch id for a manufacturer lot.
     */
    public Optional<BigInteger> resolveManufacturedBatchId(String manufacturerLotId) {
        return resolve(BlockchainOutboxEntry.EventType.LOT_MERGED.name(), AGGREGATE_MANUFACTURER_LOT, manufacturerLotId);
    }

    /**
     * Reads the recorded payload of an event as a JSON tree.
     */
    @Transactional(readOnly = true)
    public Optional<JsonNode> payload(String eventType, String aggregateType, String aggregateId) {
        return outboxRepository
                .findFirstByEventTypeAndAggregateTypeAndAggregateIdOrderByIdDesc(
                        eventType, aggregateType, aggregateId)
                .map(BlockchainOutboxEntry::getPayloadJson)
                .map(json -> {
                    try {
                        return objectMapper.readTree(json);
                    } catch (Exception e) {
                        return null;
                    }
                });
    }
}
