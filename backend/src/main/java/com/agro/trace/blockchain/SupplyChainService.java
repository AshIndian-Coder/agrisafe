package com.agro.trace.blockchain;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.web3j.model.SupplyChain;

import java.math.BigInteger;

/**
 * Thin wrapper around the generated Polygon Amoy {@code SupplyChain} contract.
 *
 * <p>Only created when {@code app.blockchain.enabled=true}; the web3j beans it
 * needs do not exist otherwise.
 */
@Service
@ConditionalOnProperty(name = "app.blockchain.enabled", havingValue = "true")
public class SupplyChainService {

    private final SupplyChain contract;

    public SupplyChainService(SupplyChain contract) {
        this.contract = contract;
    }

    public SupplyChain getContract() {
        return contract;
    }

    public BigInteger getRequestCount() throws Exception {
        return contract
                .getRequestCount()
                .send();
    }
}
