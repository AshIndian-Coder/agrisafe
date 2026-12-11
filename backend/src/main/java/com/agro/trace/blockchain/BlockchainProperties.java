package com.agro.trace.blockchain;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigInteger;

/**
 * Typed configuration for the Polygon Amoy blockchain integration.
 *
 * <p>Bound from {@code app.blockchain.*}. Every value has a safe default so the
 * application boots with no chain configuration at all — the integration only
 * activates when {@link #enabled} is {@code true}.
 */
@Getter
@Setter
@ConfigurationProperties(prefix = "app.blockchain")
public class BlockchainProperties {

    /** Master switch. When false the mock gateway is used and nothing touches the chain. */
    private boolean enabled = false;

    /** Human readable network name recorded on every transaction reference. */
    private String targetNetwork = "POLYGON_AMOY_TESTNET";

    /** Deployed contract address on Polygon Amoy. */
    private String contractAddress = "";

    /** JSON-RPC endpoint, e.g. https://rpc-amoy.polygon.technology */
    private String rpcUrl = "";

    /** Private key of the funded Amoy wallet that relays transactions. */
    private String privateKey = "";

    /**
     * Who signs the chain writes.
     *
     * <ul>
     *   <li>{@code web3j} — sign locally with {@link #privateKey};</li>
     *   <li>{@code thirdweb} — hand the calldata to the thirdweb transaction
     *       API, which signs from a sponsored smart account. No private key
     *       has to exist on this machine.</li>
     * </ul>
     */
    private String submitter = "web3j";

    /** Base URL of the thirdweb transaction API. */
    private Thirdweb thirdweb = new Thirdweb();

    /** How long to wait for the transaction receipt through the RPC endpoint, in milliseconds. */
    private long receiptTimeoutMs = 60_000L;

    /** How often the receipt is polled while waiting, in milliseconds. */
    private long receiptPollIntervalMs = 1_500L;

    /** Polygon Amoy chain id (80002). */
    private long chainId = 80002L;

    /** Gas price in wei. Polygon Amoy supports legacy txs with a low gas price. */
    private BigInteger gasPrice = BigInteger.valueOf(30_000_000_000L);

    /** Gas limit per transaction. */
    private BigInteger gasLimit = BigInteger.valueOf(3_000_000L);

    /**
     * When true, a failing chain write aborts the surrounding business
     * transaction. When false (the default) chain failures are swallowed and
     * the event is queued in {@code blockchain_outbox} for a later retry, so
     * the product flow never breaks because of RPC or wallet problems.
     */
    private boolean failOnError = false;

    /** How often the outbox worker retries queued events, in milliseconds. */
    private long retryIntervalMs = 60_000L;

    /** Maximum retries before a queued event is parked as FAILED. */
    private int maxRetries = 5;

    /**
     * Address used as the on-chain counterparty when a participant has not
     * linked a wallet yet. Defaults to the relayer wallet's own address.
     */
    private String fallbackCounterpartyAddress = "";

    /**
     * thirdweb transaction API settings — used when {@link #submitter} is
     * {@code thirdweb}.
     */
    @Getter
    @Setter
    public static class Thirdweb {

        /** Base URL of the thirdweb API. */
        private String baseUrl = "https://api.thirdweb.com";

        /** Project secret key — backend only, never sent to a browser. */
        private String secretKey = "";

        /** Project client id, used for informational reads. */
        private String clientId = "";

        /**
         * The smart account thirdweb signs from — the certified AgriSafe
         * relayer.
         *
         * <p>Polygon Amoy does not support the EIP-7702 account path, so the
         * plain server-wallet address cannot send transactions; the sponsored
         * smart account can.
         */
        private String fromAddress = "";

        /** How long to wait for a transaction to confirm, in milliseconds. */
        private long timeoutMs = 120_000L;

        /** How often the transaction is polled while waiting, in milliseconds. */
        private long pollIntervalMs = 2_000L;
    }
}
