package com.agro.trace.blockchain;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Signs chain writes through the thirdweb transaction API.
 *
 * <p>Why not sign locally: the Polygon Amoy deployment is sponsored by
 * thirdweb's smart accounts, and their bundler rejects the EIP-7702 account
 * path on Amoy. The server-side smart account
 * ({@code app.blockchain.thirdweb.from-address}) does work and thirdweb pays
 * the gas, so no private key ever has to live on this machine.
 *
 * <p>Flow:
 * <ol>
 *   <li>{@code POST /v1/transactions} with the pre-encoded calldata;</li>
 *   <li>{@code GET /v1/transactions/{id}} until the transaction is
 *       {@code CONFIRMED};</li>
 *   <li>the confirmed transaction hash is returned to the gateway, which
 *       fetches the receipt through the JSON-RPC endpoint and decodes the
 *       events.</li>
 * </ol>
 */
@Component
// Only when the chain is enabled AND this submitter is selected (see the
// matching note on Web3jTransactionSubmitter).
@ConditionalOnExpression("${app.blockchain.enabled:false} && '${app.blockchain.submitter:web3j}'.equals('thirdweb')")
@Slf4j
public class ThirdwebTransactionSubmitter implements ChainTransactionSubmitter {

    private final BlockchainProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public ThirdwebTransactionSubmitter(BlockchainProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    @Override
    public String submit(String operation, String calldata, String from) {
        String signer = (from == null || from.isBlank()) ? relayerAddress() : from;
        if (signer == null || signer.isBlank()) {
            throw new BlockchainException(operation,
                    "No signing address — set app.blockchain.thirdweb.from-address");
        }

        String transactionId = sendTransaction(operation, calldata, signer);
        log.info("[BLOCKCHAIN] {} submitted via thirdweb as {} (tx {})",
                operation, signer, transactionId);

        return awaitConfirmation(operation, transactionId);
    }

    @Override
    public String relayerAddress() {
        return properties.getThirdweb().getFromAddress();
    }

    // ─────────────────────────────────────────────────────────────────────
    // Internals
    // ─────────────────────────────────────────────────────────────────────

    private String sendTransaction(String operation, String calldata, String signer) {
        ObjectNode body = objectMapper.createObjectNode();
        body.put("chainId", properties.getChainId());
        body.put("from", signer);

        ArrayNode transactions = body.putArray("transactions");
        ObjectNode transaction = transactions.addObject();
        transaction.put("to", properties.getContractAddress());
        transaction.put("data", calldata);
        transaction.put("value", "0");

        JsonNode response = post(operation, "/v1/transactions", body);
        JsonNode ids = response.path("result").path("transactionIds");
        if (!ids.isArray() || ids.isEmpty()) {
            throw new BlockchainException(operation,
                    "thirdweb did not return a transaction id: " + truncate(response.toString()));
        }
        return ids.get(0).asText();
    }

    private String awaitConfirmation(String operation, String transactionId) {
        long deadline = System.currentTimeMillis() + properties.getThirdweb().getTimeoutMs();
        String lastStatus = "UNKNOWN";

        while (System.currentTimeMillis() < deadline) {
            JsonNode response = get(operation, "/v1/transactions/" + transactionId);
            JsonNode result = response.path("result");
            lastStatus = result.path("status").asText(lastStatus);

            if ("CONFIRMED".equalsIgnoreCase(lastStatus)) {
                String hash = result.path("transactionHash").asText(null);
                if (hash == null || hash.isBlank()) {
                    throw new BlockchainException(operation,
                            "thirdweb confirmed " + transactionId + " without a transaction hash");
                }
                log.info("[BLOCKCHAIN] {} confirmed tx={}", operation, hash);
                return hash;
            }

            if (isTerminalFailure(lastStatus)) {
                throw new BlockchainException(operation,
                        "thirdweb transaction " + transactionId + " failed (" + lastStatus + "): "
                                + errorMessage(result));
            }

            sleep(operation);
        }

        throw new BlockchainException(operation,
                "thirdweb transaction " + transactionId + " did not confirm within "
                        + properties.getThirdweb().getTimeoutMs() + " ms (last status: " + lastStatus + ")");
    }

    private boolean isTerminalFailure(String status) {
        return "FAILED".equalsIgnoreCase(status)
                || "REVERTED".equalsIgnoreCase(status)
                || "CANCELLED".equalsIgnoreCase(status)
                || "DROPPED".equalsIgnoreCase(status);
    }

    private String errorMessage(JsonNode result) {
        JsonNode error = result.path("error");
        if (error.isMissingNode() || error.isNull()) {
            error = result.path("errorMessage");
        }
        if (error.isMissingNode() || error.isNull()) {
            return "no error detail";
        }
        return error.isTextual() ? error.asText() : truncate(error.toString());
    }

    private JsonNode post(String operation, String path, ObjectNode body) {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getThirdweb().getBaseUrl() + path))
                    .timeout(Duration.ofSeconds(30))
                    .header("Content-Type", "application/json")
                    .header("x-secret-key", properties.getThirdweb().getSecretKey())
                    .header("User-Agent", userAgent())
                    .POST(HttpRequest.BodyPublishers.ofString(body.toString()))
                    .build();
            return exchange(operation, request);
        } catch (IOException e) {
            throw new BlockchainException(operation, "Could not reach thirdweb: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new BlockchainException(operation, "Interrupted while calling thirdweb", e);
        }
    }

    private JsonNode get(String operation, String path) {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getThirdweb().getBaseUrl() + path))
                    .timeout(Duration.ofSeconds(30))
                    .header("x-secret-key", properties.getThirdweb().getSecretKey())
                    .header("User-Agent", userAgent())
                    .GET()
                    .build();
            return exchange(operation, request);
        } catch (IOException e) {
            throw new BlockchainException(operation, "Could not reach thirdweb: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new BlockchainException(operation, "Interrupted while calling thirdweb", e);
        }
    }

    private JsonNode exchange(String operation, HttpRequest request)
            throws IOException, InterruptedException {
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        JsonNode json;
        try {
            json = objectMapper.readTree(response.body());
        } catch (Exception e) {
            throw new BlockchainException(operation,
                    "thirdweb returned a non-JSON response (HTTP " + response.statusCode() + "): "
                            + truncate(response.body()));
        }

        if (response.statusCode() >= 400) {
            throw new BlockchainException(operation,
                    "thirdweb rejected the request (HTTP " + response.statusCode() + "): "
                            + truncate(json.toString()));
        }
        return json;
    }

    private void sleep(String operation) {
        try {
            Thread.sleep(properties.getThirdweb().getPollIntervalMs());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new BlockchainException(operation, "Interrupted while waiting for confirmation", e);
        }
    }

    /**
     * Cloudflare rejects non-browser user agents on the thirdweb API, so the
     * request identifies itself like a normal browser.
     */
    private String userAgent() {
        return "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AgriSafe/1.0";
    }

    private String truncate(String value) {
        if (value == null) {
            return "";
        }
        return value.length() > 400 ? value.substring(0, 400) + "…" : value;
    }
}
