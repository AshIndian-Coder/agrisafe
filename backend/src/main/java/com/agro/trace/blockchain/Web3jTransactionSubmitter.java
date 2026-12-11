package com.agro.trace.blockchain;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;
import org.web3j.crypto.Credentials;
import org.web3j.crypto.RawTransaction;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.DefaultBlockParameterName;
import org.web3j.protocol.core.methods.response.EthSendTransaction;
import org.web3j.tx.RawTransactionManager;

import java.io.IOException;
import java.math.BigInteger;

/**
 * Signs chain writes locally with a funded Polygon Amoy private key.
 *
 * <p>Used when {@code app.blockchain.submitter=web3j}. The key never leaves
 * the server: the backend signs the transaction and broadcasts it through the
 * configured JSON-RPC endpoint.
 */
@Component
// Only when the chain is enabled AND this submitter is selected. Gating on
// `enabled` matters: with blockchain off, Web3Config creates no Web3j bean,
// so an enabled-less web3j submitter would fail context startup.
@ConditionalOnExpression("${app.blockchain.enabled:false} && '${app.blockchain.submitter:web3j}'.equals('web3j')")
@Slf4j
public class Web3jTransactionSubmitter implements ChainTransactionSubmitter {

    private final Web3j web3j;
    private final Credentials credentials;
    private final BlockchainProperties properties;

    public Web3jTransactionSubmitter(Web3j web3j, Credentials credentials, BlockchainProperties properties) {
        this.web3j = web3j;
        this.credentials = credentials;
        this.properties = properties;
    }

    @Override
    public String submit(String operation, String calldata, String from) {
        try {
            RawTransactionManager txManager =
                    new RawTransactionManager(web3j, credentials, properties.getChainId());

            BigInteger nonce = web3j.ethGetTransactionCount(
                            credentials.getAddress(), DefaultBlockParameterName.LATEST)
                    .send()
                    .getTransactionCount();
            RawTransaction transaction = RawTransaction.createTransaction(
                    nonce,
                    properties.getGasPrice(),
                    properties.getGasLimit(),
                    properties.getContractAddress(),
                    BigInteger.ZERO,
                    calldata);

            EthSendTransaction response = txManager.signAndSend(transaction);
            if (response.hasError()) {
                throw new BlockchainException(operation,
                        "Transaction rejected: " + response.getError().getMessage());
            }

            String hash = response.getTransactionHash();
            log.info("[BLOCKCHAIN] {} broadcast by {} tx={}", operation, credentials.getAddress(), hash);
            return hash;
        } catch (IOException e) {
            throw new BlockchainException(operation, "Could not broadcast the transaction: " + e.getMessage(), e);
        }
    }

    @Override
    public String relayerAddress() {
        return credentials.getAddress();
    }
}
