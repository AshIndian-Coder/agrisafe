package com.agro.trace.blockchain;

/**
 * Submits ABI-encoded contract calls to the chain and waits for confirmation.
 *
 * <p>The gateway encodes the call with web3j (the checked-in
 * {@code SupplyChain.json} is the single source of truth) and hands the
 * calldata to an implementation of this interface. That keeps the business
 * logic independent of <em>who</em> signs:
 *
 * <ul>
 *   <li>{@link Web3jTransactionSubmitter} — signs locally with a funded
 *       private key;</li>
 *   <li>{@link ThirdwebTransactionSubmitter} — hands the calldata to the
 *       thirdweb transaction API, which signs from a sponsored smart account
 *       (no private key ever touches this server).</li>
 * </ul>
 */
public interface ChainTransactionSubmitter {

    /**
     * Submits a contract call and blocks until the transaction is confirmed.
     *
     * @param operation logical name of the call, used in error messages
     * @param calldata  ABI-encoded call data, including the 4-byte selector
     * @param from      address that should sign; {@code null} means the
     *                  default relayer of this submitter
     * @return the hash of the confirmed transaction
     * @throws BlockchainException when the call cannot be submitted or the
     *                             transaction does not confirm
     */
    String submit(String operation, String calldata, String from);

    /**
     * The default signing address — the certified AgriSafe relayer.
     *
     * <p>The SupplyChain contract enforces role ownership on-chain (only the
     * farmer may hand a request over, only the owner of a raw batch may move
     * it to a manufacturer, …), so the relayer signs every hop and the
     * participant identity travels in the on-chain manifest.
     */
    String relayerAddress();
}
