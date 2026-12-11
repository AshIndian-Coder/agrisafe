package com.agro.trace.blockchain;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.web3j.crypto.Credentials;
import org.web3j.model.SupplyChain;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.http.HttpService;
import org.web3j.tx.ReadonlyTransactionManager;

/**
 * Web3j wiring for the Polygon Amoy testnet.
 *
 * <p>Only created when {@code app.blockchain.enabled=true}. Without this guard
 * the {@code app.blockchain.rpc-url} / {@code app.blockchain.private-key}
 * placeholders would still be resolved at startup and the application would
 * refuse to boot whenever the chain env vars are absent.
 *
 * <p>The contract wrapper is read-only: every write is encoded here and
 * handed to a {@link ChainTransactionSubmitter}, which decides who signs.
 */
@Configuration
@ConditionalOnProperty(name = "app.blockchain.enabled", havingValue = "true")
@Slf4j
public class Web3Config {

    private final BlockchainProperties properties;

    public Web3Config(BlockchainProperties properties) {
        this.properties = properties;
    }

    @Bean
    public Web3j web3j() {
        String rpcUrl = properties.getRpcUrl();
        if (rpcUrl == null || rpcUrl.isBlank()) {
            throw new IllegalStateException(
                    "app.blockchain.rpc-url is required when app.blockchain.enabled=true");
        }
        log.info("Connecting to {} at {}", properties.getTargetNetwork(), rpcUrl);
        return Web3j.build(new HttpService(rpcUrl));
    }

    /**
     * The funded relayer key.
     *
     * <p>Only needed when the backend signs locally
     * ({@code app.blockchain.submitter=web3j}).
     */
    @Bean
    @ConditionalOnProperty(name = "app.blockchain.submitter", havingValue = "web3j", matchIfMissing = true)
    public Credentials credentials() {
        String privateKey = properties.getPrivateKey();
        if (privateKey == null || privateKey.isBlank()) {
            throw new IllegalStateException(
                    "app.blockchain.private-key is required when app.blockchain.submitter=web3j");
        }
        String normalised = privateKey.startsWith("0x") ? privateKey : "0x" + privateKey;
        Credentials credentials = Credentials.create(normalised);
        log.info("Relayer wallet: {}", credentials.getAddress());
        return credentials;
    }

    /**
     * The deployed contract wrapper, generated from
     * {@code src/main/resources/blockchain/SupplyChain.json}.
     *
     * <p>Bound to a read-only transaction manager on purpose — the writes go
     * through a {@link ChainTransactionSubmitter}, so the contract is only
     * used to encode calldata, read state and decode events.
     */
    @Bean
    public SupplyChain supplyChain(Web3j web3j) {
        String contractAddress = properties.getContractAddress();
        if (contractAddress == null || contractAddress.isBlank()) {
            throw new IllegalStateException(
                    "app.blockchain.contract-address is required when app.blockchain.enabled=true");
        }
        log.info("SupplyChain contract at {} on {}",
                contractAddress, properties.getTargetNetwork());
        return SupplyChain.load(contractAddress, web3j,
                new ReadonlyTransactionManager(web3j, "agrisafe-readonly"),
                properties.getGasPrice(), properties.getGasLimit());
    }
}
