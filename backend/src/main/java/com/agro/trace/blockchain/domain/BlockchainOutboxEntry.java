package com.agro.trace.blockchain.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/**
 * Durable record of a blockchain event.
 *
 * <p>Maps the existing {@code blockchain_outbox} table. The table serves two
 * purposes:
 *
 * <ol>
 *   <li><b>Outbox</b> — when a chain write fails, the event is parked here as
 *       {@code PENDING} and retried by the outbox worker, so the product flow
 *       never breaks because of RPC or wallet problems.</li>
 *   <li><b>Chain index</b> — for confirmed events the row keeps the
 *       {@code blockchain_ref}, i.e. the numeric id the contract assigned
 *       (request id, raw batch id, manufactured batch id, allocation id).
 *       That is how a domain id such as {@code LOT-AB12CD34} is translated
 *       into the ids the contract expects.</li>
 * </ol>
 */
@Entity
@Table(name = "blockchain_outbox")
@Getter
@Setter
@NoArgsConstructor
public class BlockchainOutboxEntry {

    /** Event lifecycle. */
    public enum Status {
        /** Waiting to be written to the chain. */
        PENDING,
        /** Written and confirmed on-chain. */
        CONFIRMED,
        /** Retries exhausted — needs manual attention. */
        FAILED
    }

    /** The kind of chain event, used to pick the contract call on retry. */
    public enum EventType {
        LOT_CREATED,
        CUSTODY_TRANSFER,
        LOT_MERGED,
        BUNDLE_CREATED,
        RETAILER_RECEIPT,
        TEST_RESULT,
        QUARANTINE,
        FLAG
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "uuid", nullable = false, unique = true, length = 36)
    private String uuid = UUID.randomUUID().toString();

    @Column(name = "event_type", nullable = false, length = 64)
    private String eventType;

    @Column(name = "aggregate_type", length = 32)
    private String aggregateType;

    @Column(name = "aggregate_id", length = 64)
    private String aggregateId;

    @Column(name = "payload_json", nullable = false, columnDefinition = "TEXT")
    private String payloadJson;

    @Column(name = "status", nullable = false, length = 20)
    private String status = Status.PENDING.name();

    @Column(name = "retry_count", nullable = false)
    private int retryCount = 0;

    @Column(name = "max_retries", nullable = false)
    private int maxRetries = 5;

    @Column(name = "last_error", columnDefinition = "TEXT")
    private String lastError;

    @Column(name = "blockchain_tx_hash", length = 128)
    private String blockchainTxHash;

    /** The numeric id the contract assigned (request id, batch id, …). */
    @Column(name = "blockchain_ref", length = 128)
    private String blockchainRef;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();
}
