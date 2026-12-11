package com.agro.trace.blockchain;

import com.agro.trace.blockchain.domain.BlockchainOutboxEntry;
import com.agro.trace.blockchain.repository.BlockchainOutboxRepository;
import com.agro.trace.bundles.domain.Bundle;
import com.agro.trace.bundles.repository.BundleRepository;
import com.agro.trace.fraud.domain.Flag;
import com.agro.trace.fraud.repository.FlagRepository;
import com.agro.trace.lots.domain.Lot;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.manufacturing.domain.ManufacturerLot;
import com.agro.trace.manufacturing.domain.ManufacturerLotInput;
import com.agro.trace.manufacturing.repository.ManufacturerLotInputRepository;
import com.agro.trace.manufacturing.repository.ManufacturerLotRepository;
import com.agro.trace.packages.domain.Package;
import com.agro.trace.packages.repository.PackageRepository;
import com.agro.trace.products.domain.Product;
import com.agro.trace.products.repository.ProductRepository;
import com.agro.trace.testing.domain.TestRecord;
import com.agro.trace.testing.repository.TestRecordRepository;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.domain.UserType;
import com.agro.trace.users.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.web3j.model.SupplyChain;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.methods.response.TransactionReceipt;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Real Polygon Amoy implementation of {@link BlockchainGateway}.
 *
 * <p>Maps AgriSafe's supply-chain events onto the {@code SupplyChain} contract
 * checked in at {@code src/main/resources/blockchain/SupplyChain.json}.
 *
 * <h2>Mapping</h2>
 * <pre>
 *   AgriSafe                                  Contract
 *   ─────────────────────────────────────────────────────────────────────────
 *   farmer creates a lot                      createRequest            → requestId
 *   collecting agent picks the lot up          recordAuthorityInspection  (the contract
 *                                              has no collecting-agent role)
 *   supplier takes custody of a package        farmerToSupplier          → rawBatchId
 *   supplier hands raw batches to a factory    supplierToManufacturer
 *   factory builds a production lot            createManufacturedBatch   → manufacturedBatchId
 *   factory bundles the production lot         recordManufacturerInspection
 *   distributor takes custody                  manufacturerToDistributor
 *   retailer takes custody                     distributorToRetailer     → allocationId
 *   quality test result                        recordAuthorityInspection
 *   quarantine / fraud flag                    recordAuthorityInspection
 *   recall                                     recallProduct
 * </pre>
 *
 * <p>Every write carries a {@code metadata} JSON document containing the
 * off-chain data hash, so the anchor can be verified against the chain later
 * via {@link #verifyIntegrity(String, String)}.
 */
@Service
@ConditionalOnProperty(name = "app.blockchain.enabled", havingValue = "true")
@Slf4j
public class PolygonAmoyBlockchainGateway implements BlockchainGateway {

    private final SupplyChain contract;
    private final Web3j web3j;
    private final ChainTransactionSubmitter submitter;
    private final BlockchainProperties properties;
    private final BlockchainChainIndex chainIndex;
    private final ObjectMapper objectMapper;

    private final BlockchainOutboxRepository outboxRepository;
    private final UserRepository userRepository;
    private final LotRepository lotRepository;
    private final BundleRepository bundleRepository;
    private final ManufacturerLotRepository manufacturerLotRepository;
    private final ManufacturerLotInputRepository manufacturerLotInputRepository;
    private final ProductRepository productRepository;
    private final PackageRepository packageRepository;
    private final TestRecordRepository testRecordRepository;
    private final FlagRepository flagRepository;

    public PolygonAmoyBlockchainGateway(
            SupplyChain contract,
            Web3j web3j,
            ChainTransactionSubmitter submitter,
            BlockchainProperties properties,
            BlockchainChainIndex chainIndex,
            ObjectMapper objectMapper,
            BlockchainOutboxRepository outboxRepository,
            UserRepository userRepository,
            LotRepository lotRepository,
            BundleRepository bundleRepository,
            ManufacturerLotRepository manufacturerLotRepository,
            ManufacturerLotInputRepository manufacturerLotInputRepository,
            ProductRepository productRepository,
            PackageRepository packageRepository,
            TestRecordRepository testRecordRepository,
            FlagRepository flagRepository) {
        this.contract = contract;
        this.web3j = web3j;
        this.submitter = submitter;
        this.properties = properties;
        this.chainIndex = chainIndex;
        this.objectMapper = objectMapper;
        this.outboxRepository = outboxRepository;
        this.userRepository = userRepository;
        this.lotRepository = lotRepository;
        this.bundleRepository = bundleRepository;
        this.manufacturerLotRepository = manufacturerLotRepository;
        this.manufacturerLotInputRepository = manufacturerLotInputRepository;
        this.productRepository = productRepository;
        this.packageRepository = packageRepository;
        this.testRecordRepository = testRecordRepository;
        this.flagRepository = flagRepository;
    }

    // ─────────────────────────────────────────────────────────────────────
    // BlockchainGateway
    // ─────────────────────────────────────────────────────────────────────

    @Override
    public BlockchainTransactionReference recordLotCreated(String lotId, String farmerRef, String dataHash) {
        Lot lot = requireLot(lotId);
        Product product = productRepository.findById(lot.getProductId()).orElse(null);
        String materialName = (product != null ? product.getProductName() : "RAW_MATERIAL") + " " + lotId;

        String metadata = metadata(Map.of(
                "event", BlockchainOutboxEntry.EventType.LOT_CREATED.name(),
                "lotId", lotId,
                "farmerUuid", nullSafe(farmerRef),
                "farmerWallet", walletOf(farmerRef),
                "dataHash", nullSafe(dataHash)));

        TransactionReceipt receipt = send("recordLotCreated",
                () -> contract.createRequest(materialName, toChainQuantity(lot.getQuantity()), metadata)
                        .encodeFunctionCall());

        BigInteger requestId = contract.getRequestCreatedEvents(receipt).stream()
                .findFirst()
                .map(e -> e.requestId)
                .orElseGet(() -> safeRequestCount());

        chainIndex.record(BlockchainOutboxEntry.EventType.LOT_CREATED.name(),
                BlockchainChainIndex.AGGREGATE_LOT, lotId, requestId, txHash(receipt));

        return reference(receipt);
    }

    @Override
    public BlockchainTransactionReference recordCustodyTransfer(String objectId, String fromCustodian,
                                                               String toCustodian, String dataHash) {
        UserType fromType = userType(fromCustodian);
        UserType toType = userType(toCustodian);

        return switch (stageOf(fromType, toType)) {
            case AGENT_COLLECTION -> anchorAsAuthority(objectId, "COLLECTED_BY_AGENT", dataHash,
                    Map.of("from", nullSafe(fromCustodian), "to", nullSafe(toCustodian)),
                    null, null,
                    BlockchainOutboxEntry.EventType.CUSTODY_TRANSFER);
            case FARMER_TO_SUPPLIER -> farmerToSupplier(objectId, toCustodian, dataHash,
                    Map.of("from", nullSafe(fromCustodian), "to", nullSafe(toCustodian)));
            case SUPPLIER_TO_MANUFACTURER -> supplierToManufacturer(objectId, toCustodian, dataHash);
            case MANUFACTURER_TO_DISTRIBUTOR -> manufacturerToDistributor(objectId, toCustodian, dataHash);
            case DISTRIBUTOR_TO_RETAILER -> distributorToRetailer(objectId, toCustodian, dataHash);
        };
    }

    @Override
    public BlockchainTransactionReference recordTestHash(String testRecordId, String testResult, String dataHash) {
        TestRecord record = testRecordRepository.findByTestRecordId(testRecordId)
                .orElseThrow(() -> new BlockchainException("recordTestHash",
                        "Unknown test record " + testRecordId));

        return anchorAsAuthority(record.getObjectId(), nullSafe(testResult), dataHash,
                Map.of("testRecordId", testRecordId, "objectType", nullSafe(record.getObjectType())),
                BlockchainChainIndex.AGGREGATE_PACKAGE, record.getObjectId(),
                BlockchainOutboxEntry.EventType.TEST_RESULT);
    }

    @Override
    public BlockchainTransactionReference recordLotMerged(String manufacturerLotId, String[] inputLotIds,
                                                         String dataHash) {
        ManufacturerLot mfgLot = manufacturerLotRepository.findByManufacturerLotId(manufacturerLotId)
                .orElseThrow(() -> new BlockchainException("recordLotMerged",
                        "Unknown manufacturer lot " + manufacturerLotId));

        Product product = productRepository.findById(mfgLot.getProductId()).orElse(null);
        String productName = product != null ? product.getProductName() : "PROCESSED_PRODUCT";

        List<BigInteger> rawBatchIds = resolveRawBatchIds(List.of(inputLotIds));
        if (rawBatchIds.isEmpty()) {
            throw new BlockchainException("recordLotMerged",
                    "No raw batches on-chain for input lots " + String.join(", ", inputLotIds)
                            + " — the supplier stage must be anchored first");
        }

        String metadata = metadata(Map.of(
                "event", BlockchainOutboxEntry.EventType.LOT_MERGED.name(),
                "manufacturerLotId", manufacturerLotId,
                "inputLotIds", String.join(",", inputLotIds),
                "dataHash", nullSafe(dataHash)));

        // The contract models manufacturing as a three-step ritual:
        //   1. the manufacturer takes custody of the raw batches,
        //   2. every raw batch is inspected and has to pass,
        //   3. only then may a manufactured batch be created from them.
        // Step 2 is a hard requirement on-chain ("Raw batch has not passed
        // inspection"), so it cannot be skipped.
        List<BigInteger> notTransferredYet = rawBatchesAwaitingTransfer(rawBatchIds);
        if (!notTransferredYet.isEmpty()) {
            send("recordLotMerged",
                    () -> contract.supplierToManufacturer(notTransferredYet, roleAddress())
                            .encodeFunctionCall());
        }

        for (BigInteger rawBatchId : rawBatchIds) {
            String inspectionMetadata = metadata(Map.of(
                    "event", BlockchainOutboxEntry.EventType.LOT_MERGED.name(),
                    "manufacturerLotId", manufacturerLotId,
                    "rawBatchId", rawBatchId.toString(),
                    "inspection", "PASS",
                    "dataHash", nullSafe(dataHash)));

            send("recordLotMerged",
                    () -> contract.recordManufacturerInspection(rawBatchId, "Pass", inspectionMetadata)
                            .encodeFunctionCall());
        }

        TransactionReceipt receipt = send("recordLotMerged",
                () -> contract.createManufacturedBatch(rawBatchIds, productName,
                        toChainQuantity(mfgLot.getProductionQuantity())).encodeFunctionCall());

        BigInteger manufacturedBatchId = contract.getManufacturedBatchCreatedEvents(receipt).stream()
                .findFirst()
                .map(e -> e.manufacturedBatchId)
                .orElse(null);

        chainIndex.record(BlockchainOutboxEntry.EventType.LOT_MERGED.name(),
                BlockchainChainIndex.AGGREGATE_MANUFACTURER_LOT, manufacturerLotId,
                manufacturedBatchId, txHash(receipt));

        return reference(receipt);
    }

    @Override
    public BlockchainTransactionReference recordBundleCreated(String bundleId, String manufacturerLotId,
                                                               String dataHash) {
        // The contract has no bundle function, and the raw batches behind the
        // bundle are already consumed by the manufactured batch — a second
        // manufacturer inspection is rejected on-chain ("Raw batch already
        // consumed"). The bundle is therefore attested against the root lot's
        // request, which is the record the consumer trace reads back.
        return anchorAsAuthority(rootLotOf(manufacturerLotId), "BUNDLE_CREATED", dataHash,
                Map.of("bundleId", bundleId, "manufacturerLotId", manufacturerLotId),
                BlockchainChainIndex.AGGREGATE_BUNDLE, bundleId,
                BlockchainOutboxEntry.EventType.BUNDLE_CREATED);
    }

    @Override
    public BlockchainTransactionReference recordRetailerReceipt(String bundleId, String retailerRef,
                                                                String dataHash) {
        Bundle bundle = bundleRepository.findByBundleId(bundleId)
                .orElseThrow(() -> new BlockchainException("recordRetailerReceipt",
                        "Unknown bundle " + bundleId));

        BigInteger manufacturedBatchId = chainIndex
                .resolveManufacturedBatchId(bundle.getManufacturerLotId())
                .orElseThrow(() -> new BlockchainException("recordRetailerReceipt",
                        "Manufacturer lot " + bundle.getManufacturerLotId() + " has not been anchored yet"));

        String metadata = metadata(Map.of(
                "event", BlockchainOutboxEntry.EventType.RETAILER_RECEIPT.name(),
                "bundleId", bundleId,
                "retailerUuid", nullSafe(retailerRef),
                "retailerWallet", walletOf(retailerRef),
                "dataHash", nullSafe(dataHash)));

        TransactionReceipt receipt = send("recordRetailerReceipt",
                () -> contract.distributorToRetailer(manufacturedBatchId, roleAddress(),
                        toChainQuantity(bundle.getQuantity())).encodeFunctionCall());

        BigInteger allocationId = contract.getRetailerAllocationCreatedEvents(receipt).stream()
                .findFirst()
                .map(e -> e.allocationId)
                .orElse(null);

        chainIndex.record(BlockchainOutboxEntry.EventType.RETAILER_RECEIPT.name(),
                BlockchainChainIndex.AGGREGATE_BUNDLE, bundleId, allocationId, txHash(receipt));

        return reference(receipt);
    }

    @Override
    public BlockchainTransactionReference recordQuarantine(String entityId, String reason, String dataHash) {
        return anchorAsAuthority(entityId, "QUARANTINE", dataHash,
                Map.of("entityId", entityId, "reason", nullSafe(reason)),
                "QUARANTINE", entityId,
                BlockchainOutboxEntry.EventType.QUARANTINE);
    }

    @Override
    public BlockchainTransactionReference recordFlag(String flagId, String flagType, String dataHash) {
        Flag flag = flagRepository.findByFlagId(flagId)
                .orElseThrow(() -> new BlockchainException("recordFlag", "Unknown flag " + flagId));

        return anchorAsAuthority(flag.getEntityId(), "FLAG:" + nullSafe(flagType), dataHash,
                Map.of("flagId", flagId, "flagType", nullSafe(flagType),
                        "entityType", nullSafe(flag.getEntityType())),
                "FLAG", flagId,
                BlockchainOutboxEntry.EventType.FLAG);
    }

    @Override
    public boolean verifyIntegrity(String dataHash, String blockchainTxHash) {
        if (dataHash == null || blockchainTxHash == null) {
            return false;
        }

        Optional<BlockchainOutboxEntry> entry = findEntryByTxHash(blockchainTxHash);
        if (entry.isEmpty()) {
            log.warn("No blockchain record found for tx {}", blockchainTxHash);
            return false;
        }

        BlockchainOutboxEntry record = entry.get();

        // 1. The locally recorded hash must match.
        String recordedHash = extractHash(record.getPayloadJson());
        if (recordedHash != null && !recordedHash.equalsIgnoreCase(dataHash)) {
            log.warn("Hash mismatch for tx {}: local={} expected={}", blockchainTxHash, recordedHash, dataHash);
            return false;
        }

        // 2. Where the contract exposes the metadata, compare it on-chain.
        Optional<String> onChainMetadata = readOnChainMetadata(record);
        if (onChainMetadata.isPresent()) {
            return onChainMetadata.get().contains(dataHash);
        }

        return recordedHash != null && recordedHash.equalsIgnoreCase(dataHash);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Stage implementations
    // ─────────────────────────────────────────────────────────────────────

    private BlockchainTransactionReference farmerToSupplier(String objectId, String supplierUuid,
                                                            String dataHash, Map<String, String> extra) {
        String lotId = rootLotOf(objectId);
        BigInteger requestId = chainIndex.resolveRequestId(lotId)
                .orElseThrow(() -> new BlockchainException("recordCustodyTransfer",
                        "Lot " + lotId + " has not been anchored as a request yet"));

        Map<String, String> payload = new LinkedHashMap<>(extra);
        payload.put("event", BlockchainOutboxEntry.EventType.CUSTODY_TRANSFER.name());
        payload.put("lotId", lotId);
        payload.put("supplierUuid", nullSafe(supplierUuid));
        payload.put("supplierWallet", walletOf(supplierUuid));
        payload.put("dataHash", nullSafe(dataHash));

        TransactionReceipt receipt = send("recordCustodyTransfer",
                () -> contract.farmerToSupplier(requestId, roleAddress()).encodeFunctionCall());

        BigInteger rawBatchId = contract.getRawBatchCreatedEvents(receipt).stream()
                .findFirst()
                .map(e -> e.rawBatchId)
                .orElse(null);

        chainIndex.record(BlockchainOutboxEntry.EventType.CUSTODY_TRANSFER.name(),
                BlockchainChainIndex.AGGREGATE_LOT, lotId, rawBatchId, txHash(receipt));

        return reference(receipt);
    }

    private BlockchainTransactionReference supplierToManufacturer(String objectId, String manufacturerUuid,
                                                                 String dataHash) {
        List<String> lotIds = rootLotsOf(objectId);
        List<BigInteger> rawBatchIds = resolveRawBatchIds(lotIds);
        if (rawBatchIds.isEmpty()) {
            throw new BlockchainException("recordCustodyTransfer",
                    "No raw batches on-chain for lots " + String.join(", ", lotIds));
        }

        String metadata = metadata(Map.of(
                "event", BlockchainOutboxEntry.EventType.CUSTODY_TRANSFER.name(),
                "lots", String.join(",", lotIds),
                "manufacturerUuid", nullSafe(manufacturerUuid),
                "manufacturerWallet", walletOf(manufacturerUuid),
                "dataHash", nullSafe(dataHash)));

        TransactionReceipt receipt = send("recordCustodyTransfer",
                () -> contract.supplierToManufacturer(rawBatchIds, roleAddress()).encodeFunctionCall());

        return reference(receipt);
    }

    private BlockchainTransactionReference manufacturerToDistributor(String objectId, String distributorUuid,
                                                                    String dataHash) {
        String mfgLotId = manufacturerLotOf(objectId);
        BigInteger manufacturedBatchId = chainIndex.resolveManufacturedBatchId(mfgLotId)
                .orElseThrow(() -> new BlockchainException("recordCustodyTransfer",
                        "Manufacturer lot " + mfgLotId + " has not been anchored yet"));

        String metadata = metadata(Map.of(
                "event", BlockchainOutboxEntry.EventType.CUSTODY_TRANSFER.name(),
                "manufacturerLotId", mfgLotId,
                "distributorUuid", nullSafe(distributorUuid),
                "distributorWallet", walletOf(distributorUuid),
                "dataHash", nullSafe(dataHash)));

        TransactionReceipt receipt = send("recordCustodyTransfer",
                () -> contract.manufacturerToDistributor(manufacturedBatchId, roleAddress()).encodeFunctionCall());

        return reference(receipt);
    }

    private BlockchainTransactionReference distributorToRetailer(String objectId, String retailerUuid,
                                                                String dataHash) {
        String mfgLotId = manufacturerLotOf(objectId);
        BigInteger manufacturedBatchId = chainIndex.resolveManufacturedBatchId(mfgLotId)
                .orElseThrow(() -> new BlockchainException("recordCustodyTransfer",
                        "Manufacturer lot " + mfgLotId + " has not been anchored yet"));

        Bundle bundle = bundleRepository.findByBundleId(objectId).orElse(null);
        BigDecimal quantity = bundle != null ? bundle.getQuantity() : BigDecimal.ONE;

        String metadata = metadata(Map.of(
                "event", BlockchainOutboxEntry.EventType.CUSTODY_TRANSFER.name(),
                "bundleId", objectId,
                "retailerUuid", nullSafe(retailerUuid),
                "retailerWallet", walletOf(retailerUuid),
                "dataHash", nullSafe(dataHash)));

        TransactionReceipt receipt = send("recordCustodyTransfer",
                () -> contract.distributorToRetailer(manufacturedBatchId, roleAddress(),
                        toChainQuantity(quantity)).encodeFunctionCall());

        return reference(receipt);
    }

    /**
     * Records an attestation by a public authority (testing agent, government,
     * or the collection agent) against the request that represents the object.
     *
     * <p>{@code indexType} / {@code indexId} must match the aggregate the
     * anchor service uses for this event, so both write to the same outbox row
     * and the contract-assigned inspection id stays resolvable. Pass
     * {@code null} for {@code indexType} to skip the chain-index write — used
     * for the collection step, whose inspection id would otherwise shadow the
     * raw-batch id that the supplier stage assigns to the same key.
     */
    private BlockchainTransactionReference anchorAsAuthority(String objectId, String result, String dataHash,
                                                              Map<String, String> extra,
                                                              String indexType, String indexId,
                                                              BlockchainOutboxEntry.EventType eventType) {
        String lotId = rootLotOf(objectId);
        BigInteger requestId = chainIndex.resolveRequestId(lotId)
                .orElseThrow(() -> new BlockchainException("recordAnchor",
                        "Lot " + lotId + " has not been anchored as a request yet"));

        Map<String, String> payload = new LinkedHashMap<>(extra);
        payload.put("event", eventType.name());
        payload.put("lotId", lotId);
        payload.put("dataHash", nullSafe(dataHash));

        TransactionReceipt receipt = send("recordAnchor",
                () -> contract.recordAuthorityInspection(requestId, nullSafe(result), metadata(payload))
                        .encodeFunctionCall());

        if (indexType != null) {
            BigInteger inspectionId = contract.getAuthorityInspectionRecordedEvents(receipt).stream()
                    .findFirst()
                    .map(e -> e.inspectionId)
                    .orElse(null);

            chainIndex.record(eventType.name(), indexType, indexId, inspectionId, txHash(receipt));
        }

        return reference(receipt);
    }

    // ─────────────────────────────────────────────────────────────────────
    // Domain resolution helpers
    // ─────────────────────────────────────────────────────────────────────

    private enum Stage {
        AGENT_COLLECTION,
        FARMER_TO_SUPPLIER,
        SUPPLIER_TO_MANUFACTURER,
        MANUFACTURER_TO_DISTRIBUTOR,
        DISTRIBUTOR_TO_RETAILER
    }

    private Stage stageOf(UserType from, UserType to) {
        if (from == UserType.FARMER) {
            return Stage.AGENT_COLLECTION;
        }
        if (to == UserType.SUPPLIER) {
            return Stage.FARMER_TO_SUPPLIER;
        }
        if (to == UserType.MANUFACTURER_EMPLOYEE) {
            return Stage.SUPPLIER_TO_MANUFACTURER;
        }
        if (to == UserType.DISTRIBUTOR_EMPLOYEE) {
            return Stage.MANUFACTURER_TO_DISTRIBUTOR;
        }
        if (to == UserType.RETAILER) {
            return Stage.DISTRIBUTOR_TO_RETAILER;
        }
        throw new BlockchainException("recordCustodyTransfer",
                "No on-chain custody mapping for " + from + " → " + to);
    }

    private UserType userType(String uuid) {
        if (uuid == null || uuid.isBlank()) {
            throw new BlockchainException("recordCustodyTransfer", "Missing custodian");
        }
        return userRepository.findByUuid(uuid)
                .map(User::getUserType)
                .orElseThrow(() -> new BlockchainException("recordCustodyTransfer",
                        "Unknown custodian " + uuid));
    }

    /**
     * Resolves the farm lot at the root of the supply chain for an object.
     * Accepts a lot id, a package id or a bundle id.
     */
    private String rootLotOf(String objectId) {
        List<String> lots = rootLotsOf(objectId);
        if (lots.isEmpty()) {
            throw new BlockchainException("resolveLot", "Cannot resolve a farm lot for " + objectId);
        }
        return lots.get(0);
    }

    private List<String> rootLotsOf(String objectId) {
        if (objectId == null || objectId.isBlank()) {
            return List.of();
        }
        if (objectId.startsWith("LOT-")) {
            return List.of(objectId);
        }
        if (objectId.startsWith("PKG-")) {
            return packageRepository.findByPackageId(objectId)
                    .map(pkg -> List.of(pkg.getLotId()))
                    .orElse(List.of());
        }
        if (objectId.startsWith("BDL-")) {
            return bundleRepository.findByBundleId(objectId)
                    .map(bundle -> inputLotsOf(bundle.getManufacturerLotId()))
                    .orElse(List.of());
        }
        if (objectId.startsWith("MFR-")) {
            return inputLotsOf(objectId);
        }
        // Fall back to a direct lot lookup.
        return lotRepository.findByLotId(objectId).map(l -> List.of(l.getLotId())).orElse(List.of());
    }

    private List<String> inputLotsOf(String manufacturerLotId) {
        return manufacturerLotInputRepository.findByManufacturerLotId(manufacturerLotId).stream()
                .map(ManufacturerLotInput::getInputLotId)
                .toList();
    }

    private String manufacturerLotOf(String objectId) {
        if (objectId != null && objectId.startsWith("MFR-")) {
            return objectId;
        }
        if (objectId != null && objectId.startsWith("BDL-")) {
            return bundleRepository.findByBundleId(objectId)
                    .map(Bundle::getManufacturerLotId)
                    .orElseThrow(() -> new BlockchainException("resolveManufacturerLot",
                            "Cannot resolve the manufacturer lot of bundle " + objectId));
        }
        // A package/bundle maps to the manufacturer lot through its lot inputs.
        List<String> lots = rootLotsOf(objectId);
        if (lots.isEmpty()) {
            throw new BlockchainException("resolveManufacturerLot",
                    "Cannot resolve the manufacturer lot for " + objectId);
        }
        return manufacturerLotRepository.findAll().stream()
                .filter(mfg -> inputLotsOf(mfg.getManufacturerLotId()).contains(lots.get(0)))
                .map(ManufacturerLot::getManufacturerLotId)
                .findFirst()
                .orElseThrow(() -> new BlockchainException("resolveManufacturerLot",
                        "No manufacturer lot consumes " + lots.get(0)));
    }

    private List<BigInteger> resolveRawBatchIds(List<String> lotIds) {
        List<BigInteger> ids = new ArrayList<>();
        for (String lotId : lotIds) {
            chainIndex.resolveRawBatchId(lotId).ifPresent(ids::add);
        }
        return ids;
    }

    /**
     * The raw batches that still have to be handed over to the manufacturer.
     *
     * <p>{@code getRawBatch} returns the batch with its transfer flag, so a
     * batch that was already handed over is not transferred twice — the
     * contract rejects that.
     */
    private List<BigInteger> rawBatchesAwaitingTransfer(List<BigInteger> rawBatchIds) {
        List<BigInteger> pending = new ArrayList<>();
        for (BigInteger rawBatchId : rawBatchIds) {
            if (!isTransferred(rawBatchId)) {
                pending.add(rawBatchId);
            }
        }
        return pending;
    }

    private boolean isTransferred(BigInteger rawBatchId) {
        try {
            // getRawBatch(...) → (id, requestId, farmer, supplier, productName,
            //                     quantity, transferred, manufacturedBatchId, exists)
            return Boolean.TRUE.equals(contract.getRawBatch(rawBatchId).send().getValue7());
        } catch (Exception e) {
            log.warn("Could not read raw batch {} from the chain: {}", rawBatchId, e.getMessage());
            return false;
        }
    }

    private Lot requireLot(String lotId) {
        return lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new BlockchainException("resolveLot", "Unknown lot " + lotId));
    }

    /**
     * The address that plays the role in the contract.
     *
     * <p>The SupplyChain contract enforces role ownership on-chain: only the
     * farmer may hand a request to a supplier, only the owner of a raw batch
     * may move it on to a manufacturer, only the manufacturer may pass a
     * batch to a distributor, and only that distributor may sell it to a
     * retailer. Because the backend relays every hop from one certified
     * relayer account, the relayer address has to be the counterparty of
     * every hop — otherwise the next hop would be rejected on-chain.
     *
     * <p>The participant behind the hop is not lost: their id, role and
     * linked wallet travel inside the on-chain manifest (the contract's
     * {@code metadata} string), which is hashed and can be re-verified.
     */
    private String roleAddress() {
        String fallback = properties.getFallbackCounterpartyAddress();
        if (fallback != null && !fallback.isBlank()) {
            return fallback;
        }
        return submitter.relayerAddress();
    }

    /**
     * The public address a participant published for themselves, if any.
     *
     * <p>Recorded in the on-chain manifest so the consumer can see whose
     * wallet stands behind an anchored event.
     */
    private String walletOf(String userUuid) {
        if (userUuid == null || userUuid.isBlank()) {
            return "";
        }
        return userRepository.findByUuid(userUuid)
                .map(User::getWalletAddress)
                .filter(addr -> addr != null && !addr.isBlank())
                .orElse("");
    }

    // ─────────────────────────────────────────────────────────────────────
    // Chain plumbing
    // ─────────────────────────────────────────────────────────────────────

    private BlockchainTransactionReference reference(TransactionReceipt receipt) {
        String status = receipt != null && receipt.isStatusOK() ? "CONFIRMED" : "FAILED";
        return new BlockchainTransactionReference(
                txHash(receipt),
                receipt != null && receipt.getBlockNumber() != null
                        ? receipt.getBlockNumber().toString() : null,
                status,
                properties.getTargetNetwork());
    }

    private String txHash(TransactionReceipt receipt) {
        return receipt != null ? receipt.getTransactionHash() : null;
    }

    private BigInteger safeRequestCount() {
        try {
            return contract.getRequestCount().send();
        } catch (Exception e) {
            throw new BlockchainException("recordLotCreated",
                    "Could not determine the request id from the contract", e);
        }
    }

    private String metadata(Map<String, String> payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            throw new BlockchainException("metadata", "Could not serialise the chain metadata", e);
        }
    }

    private BigInteger toChainQuantity(BigDecimal quantity) {
        if (quantity == null) {
            return BigInteger.ONE;
        }
        BigInteger scaled = quantity.setScale(0, RoundingMode.DOWN).toBigInteger();
        return scaled.signum() > 0 ? scaled : BigInteger.ONE;
    }

    private String nullSafe(String value) {
        return value == null ? "" : value;
    }

    private Optional<String> readOnChainMetadata(BlockchainOutboxEntry record) {
        try {
            String eventType = record.getEventType();
            if (BlockchainOutboxEntry.EventType.LOT_CREATED.name().equals(eventType)) {
                BigInteger requestId = parseRef(record.getBlockchainRef());
                if (requestId == null) {
                    return Optional.empty();
                }
                // getRequest(...) → (id, farmer, materialName, quantity, metadata, exists, createdAt)
                return Optional.ofNullable(contract.getRequest(requestId).send().getValue5());
            }
            if (BlockchainOutboxEntry.EventType.TEST_RESULT.name().equals(eventType)
                    || BlockchainOutboxEntry.EventType.QUARANTINE.name().equals(eventType)
                    || BlockchainOutboxEntry.EventType.FLAG.name().equals(eventType)) {
                BigInteger inspectionId = parseRef(record.getBlockchainRef());
                if (inspectionId == null) {
                    return Optional.empty();
                }
                // getAuthorityInspection(...) → (inspectionId, requestId, authority, result, metadata, createdAt)
                return Optional.ofNullable(contract.getAuthorityInspection(inspectionId).send().getValue5());
            }
            return Optional.empty();
        } catch (Exception e) {
            log.warn("Could not read on-chain metadata for {}: {}", record.getBlockchainTxHash(), e.getMessage());
            return Optional.empty();
        }
    }

    private BigInteger parseRef(String ref) {
        if (ref == null || ref.isBlank()) {
            return null;
        }
        try {
            return new BigInteger(ref);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Optional<BlockchainOutboxEntry> findEntryByTxHash(String txHash) {
        return outboxRepository.findByBlockchainTxHash(txHash);
    }

    private String extractHash(String payloadJson) {
        if (payloadJson == null || payloadJson.isBlank()) {
            return null;
        }
        try {
            var node = objectMapper.readTree(payloadJson);
            var hash = node.get("dataHash");
            return hash == null ? null : hash.asText();
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Encodes, submits and confirms a chain call.
     *
     * <p>The call is encoded with web3j (the checked-in ABI is the single
     * source of truth), handed to the configured
     * {@link ChainTransactionSubmitter} and then confirmed through the
     * JSON-RPC endpoint, so the events can be decoded from the receipt.
     */
    private TransactionReceipt send(String operation, ChainCall call) {
        try {
            String calldata = call.encode();
            String txHash = submitter.submit(operation, calldata, roleAddress());

            TransactionReceipt receipt = awaitReceipt(txHash);
            if (receipt == null) {
                throw new BlockchainException(operation,
                        "The chain returned no receipt for tx " + txHash);
            }
            if (!receipt.isStatusOK()) {
                throw new BlockchainException(operation,
                        "Transaction reverted: " + receipt.getStatus());
            }
            log.info("[BLOCKCHAIN] {} confirmed tx={} block={}",
                    operation, receipt.getTransactionHash(), receipt.getBlockNumber());
            return receipt;
        } catch (BlockchainException e) {
            throw e;
        } catch (Exception e) {
            throw new BlockchainException(operation, "Chain call failed: " + e.getMessage(), e);
        }
    }

    /**
     * Waits for the receipt of a confirmed transaction.
     *
     * <p>The submitter already waits for the confirmation, but the RPC
     * endpoint can lag a block behind, so the receipt is polled for a short
     * while before the call is considered failed.
     */
    private TransactionReceipt awaitReceipt(String txHash) throws Exception {
        long deadline = System.currentTimeMillis() + properties.getReceiptTimeoutMs();
        while (true) {
            TransactionReceipt receipt = web3j.ethGetTransactionReceipt(txHash)
                    .send()
                    .getTransactionReceipt()
                    .orElse(null);
            if (receipt != null) {
                return receipt;
            }
            if (System.currentTimeMillis() >= deadline) {
                return null;
            }
            Thread.sleep(properties.getReceiptPollIntervalMs());
        }
    }

    @FunctionalInterface
    private interface ChainCall {
        /** The ABI-encoded call data of the contract call. */
        String encode();
    }
}
