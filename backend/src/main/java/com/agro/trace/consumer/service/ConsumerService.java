package com.agro.trace.consumer.service;

import com.agro.trace.blockchain.BlockchainChainIndex;
import com.agro.trace.blockchain.BlockchainProperties;
import com.agro.trace.blockchain.domain.BlockchainOutboxEntry;
import com.agro.trace.blockchain.repository.BlockchainOutboxRepository;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.domain.TestResult;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.consumer.dto.ProductVerificationResponse;
import com.agro.trace.lots.domain.Lot;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.products.domain.Product;
import com.agro.trace.products.repository.ProductRepository;
import com.agro.trace.testing.repository.TestRecordRepository;
import com.agro.trace.traceability.repository.TraceEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class ConsumerService {

    private final LotRepository lotRepository;
    private final ProductRepository productRepository;
    private final TraceEventRepository traceEventRepository;
    private final TestRecordRepository testRecordRepository;
    private final BlockchainProperties blockchainProperties;
    private final BlockchainOutboxRepository outboxRepository;
    private final com.agro.trace.bundles.repository.BundleRepository bundleRepository;
    private final com.agro.trace.manufacturing.repository.ManufacturerLotInputRepository manufacturerLotInputRepository;
    private final com.agro.trace.packages.repository.PackageRepository packageRepository;
    private final com.agro.trace.users.repository.UserRepository userRepository;
    private final com.agro.trace.manufacturing.repository.ManufacturerLotRepository manufacturerLotRepository;
    private final com.agro.trace.admin.service.SystemSettingsService systemSettings;

    /**
     * Resolve a scanned token to its origin lot. Accepts a lot QR/id, a bundle
     * QR, or an item QR inside a bundle (which resolves through the bundle to
     * the first input lot of its manufacturing lot).
     */
    private Lot resolveLot(String qrToken) {
        var lots = lotRepository.findAll();
        var direct = lots.stream()
                .filter(l -> qrToken.equals(l.getQrId()) || qrToken.equals(l.getLotId()))
                .findFirst();
        if (direct.isPresent()) return direct.get();

        var bundle = bundleRepository.findByQrId(qrToken)
                .or(() -> bundleRepository.findByItemQrId(qrToken))
                .orElse(null);
        if (bundle != null && bundle.getManufacturerLotId() != null) {
            var inputs = manufacturerLotInputRepository.findByManufacturerLotId(bundle.getManufacturerLotId());
            for (var input : inputs) {
                String inId = input.getInputLotId();
                if (inId != null && inId.startsWith("PKG-")) {
                    var pkg = packageRepository.findByPackageId(inId).orElse(null);
                    if (pkg != null) {
                        var parent = lotRepository.findByLotId(pkg.getLotId()).orElse(null);
                        if (parent != null) return parent;
                    }
                } else if (inId != null) {
                    var parent = lotRepository.findByLotId(inId).orElse(null);
                    if (parent != null) return parent;
                }
            }
        }
        throw new EntityNotFoundException("Product", qrToken);
    }

    public ProductVerificationResponse verifyProduct(String qrToken) {
        Lot lot = resolveLot(qrToken);

        Product product = productRepository.findById(lot.getProductId())
                .orElse(null);

        // Run verification checks. When the token resolved through a bundle
        // (bundle/item QR), retail receipt is read from the bundle itself.
        var bundleForChecks = bundleRepository.findByQrId(qrToken)
                .or(() -> bundleRepository.findByItemQrId(qrToken))
                .orElse(null);
        boolean traceabilityComplete = isTraceabilityComplete(lot);
        boolean retailerReceived = bundleForChecks != null
                ? bundleForChecks.isRetailerReceived()
                : (lot.getStatus() == LotStatus.AT_RETAILER
                || lot.getStatus() == LotStatus.READY_FOR_SALE
                || lot.getStatus() == LotStatus.SOLD);
        boolean recalled = lot.isRecalled();
        boolean qualityPassed = hasQualityPassed(lot);
        boolean isBlocked = isProductBlocked(lot);

        String verificationStatus;
        String reason = null;

        if (recalled) {
            verificationStatus = "RECALLED";
            reason = "RECALLED / DO NOT CONSUME";
        } else if (isBlocked) {
            verificationStatus = "NOT_VERIFIED";
            reason = "PRODUCT_BLOCKED";
        } else if (!qualityPassed) {
            verificationStatus = "NOT_VERIFIED";
            reason = "QUALITY_CHECK_FAILED";
        } else if (!traceabilityComplete) {
            verificationStatus = "NOT_VERIFIED";
            reason = "TRACEABILITY_INCOMPLETE";
        } else if (!retailerReceived) {
            verificationStatus = "NOT_VERIFIED";
            reason = "PRODUCT_NOT_YET_AT_RETAILER";
        } else {
            verificationStatus = "VERIFIED";
        }

        var events = traceEventRepository
                .findByObjectTypeAndObjectIdOrderByEventTimestampAsc("LOT", lot.getLotId());

        String blockchainStatus = blockchainStatus(lot);

        // Item/bundle context when the token resolved through a bundle.
        var bundle = bundleRepository.findByQrId(qrToken)
                .or(() -> bundleRepository.findByItemQrId(qrToken))
                .orElse(null);
        String bundleId = bundle != null ? bundle.getBundleId() : null;
        Instant manufacturingDate = lot.getCreatedAt();
        if (bundle != null && bundle.getManufacturerLotId() != null) {
            var mfgLot = manufacturerLotRepository.findByManufacturerLotId(bundle.getManufacturerLotId()).orElse(null);
            if (mfgLot != null && mfgLot.getProcessingDate() != null) {
                manufacturingDate = mfgLot.getProcessingDate();
            }
        }
        long shelfLifeDays = shelfLifeDays(product != null ? product.getCategory() : null);
        Instant expiryDate = manufacturingDate != null
                ? manufacturingDate.plusSeconds(shelfLifeDays * 86400L) : null;

        String farmState = stateFromAddress(lot.getOriginAddress());

        // A batch is often filled from several farms. The customer scan lists
        // every origin merged into it, not just the first one.
        java.util.List<String> originPlaces = new java.util.ArrayList<>();
        if (bundle != null && bundle.getManufacturerLotId() != null) {
            for (var input : manufacturerLotInputRepository.findByManufacturerLotId(bundle.getManufacturerLotId())) {
                Lot origin = null;
                String inId = input.getInputLotId();
                if (inId != null && inId.startsWith("PKG-")) {
                    var inPkg = packageRepository.findByPackageId(inId).orElse(null);
                    if (inPkg != null) origin = lotRepository.findByLotId(inPkg.getLotId()).orElse(null);
                } else if (inId != null) {
                    origin = lotRepository.findByLotId(inId).orElse(null);
                }
                if (origin == null) continue;
                // Customers see where the food came from at state level, never
                // the farmer or any other participant's name.
                String oState = stateFromAddress(origin.getOriginAddress());
                if (oState != null && !originPlaces.contains(oState)) originPlaces.add(oState);
            }
        }
        if (originPlaces.isEmpty() && farmState != null) {
            originPlaces.add(farmState);
        }

        return new ProductVerificationResponse(
                verificationStatus,
                product != null ? product.getProductName() : "Unknown",
                "Government Verified Producer",
                lot.getCreatedAt(),
                qualityPassed ? "PASSED" : "NOT_PASSED",
                traceabilityComplete,
                retailerReceived,
                recalled,
                reason,
                events.size(),
                blockchainStatus,
                lot.getBlockchainRef(),
                // Never expose a participant's name to the public scan.
                null,
                farmState,
                bundleId,
                bundle != null ? bundle.getManufacturerLotId() : null,
                originPlaces,
                manufacturingDate,
                expiryDate,
                purityPercent(lot)
        );
    }

    /** Last comma-separated part of an origin address is the state. */
    private String stateFromAddress(String address) {
        if (address == null || !address.contains(",")) return null;
        String[] parts = address.split(",");
        return parts[parts.length - 1].trim();
    }

    private long shelfLifeDays(String category) {
        if (category == null) return 180;
        String c = category.toLowerCase();
        if (c.contains("dairy") || c.contains("milk")) return 7;
        if (c.contains("oil")) return 365;
        if (c.contains("cereal") || c.contains("pulse") || c.contains("grain")) return 365;
        if (c.contains("spice")) return 365;
        if (c.contains("tea") || c.contains("coffee") || c.contains("beverage")) return 270;
        return 180;
    }

    /** Passed share (0-100) across every quality test on this lot's packages. */
    private Double purityPercent(Lot lot) {
        var packages = packageRepository.findByLotId(lot.getLotId());
        if (packages.isEmpty()) return null;
        long total = 0;
        long passed = 0;
        for (var pkg : packages) {
            var records = testRecordRepository.findByObjectTypeAndObjectIdOrderByTestedAtDesc("PACKAGE", pkg.getPackageId());
            total += records.size();
            passed += records.stream().filter(r -> r.getResult() == TestResult.PASS).count();
        }
        if (total == 0) return null;
        return Math.round((passed * 1000.0 / total)) / 10.0;
    }

    /** Every quality test recorded for the lot behind this token (oldest first). */
    public List<com.agro.trace.consumer.dto.PublicTestResponse> getProductTests(String qrToken) {
        Lot lot = resolveLot(qrToken);
        var packages = packageRepository.findByLotId(lot.getLotId());
        var out = new java.util.ArrayList<com.agro.trace.consumer.dto.PublicTestResponse>();
        for (var pkg : packages) {
            for (var r : testRecordRepository.findByObjectTypeAndObjectIdOrderByTestedAtDesc("PACKAGE", pkg.getPackageId())) {
                // Tester identity and internal ids stay on the server.
                out.add(new com.agro.trace.consumer.dto.PublicTestResponse(
                        r.getStandardName(), r.getMeasuredValue(), r.getUnit(),
                        r.getResult() != null ? r.getResult().name() : null,
                        r.getMinThreshold(), r.getMaxThreshold(),
                        r.isMandatory(), r.getTestedAt()));
            }
        }
        out.sort(java.util.Comparator.comparing(
                com.agro.trace.consumer.dto.PublicTestResponse::testedAt,
                java.util.Comparator.nullsLast(java.time.Instant::compareTo)));
        return out;
    }

    /**
     * The real on-chain anchoring state of the lot.
     *
     * <p>Deliberately independent from {@code traceabilityComplete}: a lot can
     * have a complete paper trail without ever having been anchored on-chain.
     */
    private String blockchainStatus(Lot lot) {
        if (!blockchainProperties.isEnabled() || !systemSettings.isBlockchainAnchoringEnabled()) {
            return "DISABLED";
        }
        if (lot.getBlockchainRef() != null && !lot.getBlockchainRef().isBlank()) {
            return "ANCHORED";
        }
        boolean queued = outboxRepository
                .findByEventTypeAndAggregateTypeAndAggregateIdOrderByIdAsc(
                        BlockchainOutboxEntry.EventType.LOT_CREATED.name(),
                        BlockchainChainIndex.AGGREGATE_LOT, lot.getLotId())
                .stream()
                .anyMatch(e -> BlockchainOutboxEntry.Status.PENDING.name().equals(e.getStatus()));
        return queued ? "QUEUED" : "NOT_ANCHORED";
    }

    /**
     * Customer-safe journey: what happened and when. Actor names, roles,
     * coordinates, addresses and blockchain bookkeeping never leave the server.
     */
    public List<com.agro.trace.consumer.dto.PublicTraceStep> getProductTraceSummary(String qrToken) {
        Lot lot = resolveLot(qrToken);

        return traceEventRepository.findByObjectTypeAndObjectIdOrderByEventTimestampAsc("LOT", lot.getLotId())
                .stream()
                .filter(e -> e.getAction() != null)
                .filter(e -> !e.getAction().name().toUpperCase().startsWith("BLOCKCHAIN"))
                .map(e -> new com.agro.trace.consumer.dto.PublicTraceStep(
                        e.getAction().name(), e.getEventTimestamp()))
                .toList();
    }

    /**
     * Items a customer can browse and scan: one entry per static item QR of a
     * bundle that has actually reached a retailer shelf. In-transit goods are
     * never listed.
     */
    public List<com.agro.trace.consumer.dto.PublicItemResponse> listPublicItems() {
        var byQr = new java.util.LinkedHashMap<String, com.agro.trace.consumer.dto.PublicItemResponse>();
        for (var bundle : bundleRepository.findAll()) {
            if (!bundle.isRetailerReceived() || bundle.getItemQrId() == null
                    || byQr.containsKey(bundle.getItemQrId())) {
                continue;
            }
            var mfgLot = bundle.getManufacturerLotId() != null
                    ? manufacturerLotRepository.findByManufacturerLotId(bundle.getManufacturerLotId()).orElse(null)
                    : null;
            Product product = mfgLot != null && mfgLot.getProductId() != null
                    ? productRepository.findById(mfgLot.getProductId()).orElse(null)
                    : null;
            Instant made = mfgLot != null && mfgLot.getProcessingDate() != null
                    ? mfgLot.getProcessingDate() : bundle.getCreatedAt();
            Instant expiry = made != null
                    ? made.plusSeconds(shelfLifeDays(product != null ? product.getCategory() : null) * 86400L)
                    : null;
            byQr.put(bundle.getItemQrId(), new com.agro.trace.consumer.dto.PublicItemResponse(
                    bundle.getItemQrId(),
                    product != null ? product.getProductName() : "AgriSafe product",
                    bundle.getManufacturerLotId(),
                    made,
                    expiry));
        }
        return new java.util.ArrayList<>(byQr.values());
    }

    private boolean isTraceabilityComplete(Lot lot) {
        return lot.getAcceptedAt() != null
                && lot.getStatus() != LotStatus.CREATED;
    }

    private boolean hasQualityPassed(Lot lot) {
        var failedRecords = testRecordRepository
                .findByObjectTypeAndObjectIdAndResult("LOT", lot.getLotId(), TestResult.FAIL);
        return failedRecords.isEmpty();
    }

    private boolean isProductBlocked(Lot lot) {
        return lot.getStatus() == LotStatus.QUARANTINED
                || lot.getStatus() == LotStatus.REJECTED
                || lot.getStatus() == LotStatus.SUSPENDED
                || lot.getStatus() == LotStatus.TEST_FAILED;
    }
}