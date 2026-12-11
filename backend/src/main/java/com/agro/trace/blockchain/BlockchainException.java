package com.agro.trace.blockchain;

/**
 * Raised when an on-chain operation cannot be completed.
 *
 * <p>Always wrapped by {@link BlockchainAnchorService}, which decides whether
 * the surrounding business transaction should fail (see
 * {@code app.blockchain.fail-on-boot}) or the event should be queued for a
 * later retry.
 */
public class BlockchainException extends RuntimeException {

    private final String operation;

    public BlockchainException(String operation, String message) {
        super(message);
        this.operation = operation;
    }

    public BlockchainException(String operation, String message, Throwable cause) {
        super(message, cause);
        this.operation = operation;
    }

    public String getOperation() {
        return operation;
    }
}
