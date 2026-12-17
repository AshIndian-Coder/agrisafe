package com.agro.trace.manufacturing.service;

import com.agro.trace.blockchain.BlockchainAnchorService;
import com.agro.trace.bundles.domain.Bundle;
import com.agro.trace.bundles.repository.BundleRepository;
import com.agro.trace.common.domain.ActionType;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.common.exception.InvalidStateTransitionException;
import com.agro.trace.common.validation.LocationRequirement;
import com.agro.trace.lots.domain.Lot;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.manufacturing.domain.ManufacturerLot;
import com.agro.trace.manufacturing.domain.ManufacturerLotInput;
import com.agro.trace.manufacturing.dto.ManufacturerLotCreateRequest;
import com.agro.trace.manufacturing.dto.ManufacturerLotLineageResponse;
import com.agro.trace.manufacturing.dto.ManufacturerLotResponse;
import com.agro.trace.manufacturing.repository.ManufacturerLotInputRepository;
import com.agro.trace.manufacturing.repository.ManufacturerLotRepository;
import com.agro.trace.qr.service.QrService;
import com.agro.trace.traceability.service.TraceEventService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ManufacturerService {

    private final ManufacturerLotRepository manufacturerLotRepository;
    private final ManufacturerLotInputRepository manufacturerLotInputRepository;
    private final LotRepository lotRepository;
    private final com.agro.trace.packages.repository.PackageRepository packageRepository;
    private final BundleRepository bundleRepository;
    private final com.agro.trace.bundles.repository.BundleItemRepository bundleItemRepository;
    private final com.agro.trace.users.repository.UserRepository userRepository;
    private final com.agro.trace.transfers.service.TransferOtpService transferOtpService;
    private final QrService qrService;
    private final TraceEventService traceEventService;
    private final BlockchainAnchorService blockchainAnchorService;

    @Transactional
    public ManufacturerLotResponse createManufacturerLot(ManufacturerLotCreateRequest request, String employeeUuid,
                                                         BigDecimal latitude, BigDecimal longitude) {
        LocationRequirement.require(latitude, longitude, "create a production lot");

        // Every quantity override must name an input that is actually listed.
        if (request.inputQuantities() != null) {
            for (String key : request.inputQuantities().keySet()) {
                if (!request.inputLotIds().contains(key)) {
                    throw new BusinessException("UNKNOWN_INPUT_QUANTITY",
                            "A quantity was given for " + key + ", which is not one of the inputs.", 400);
                }
            }
        }

        // Verify every input exists and is in a state the plant can consume,
        // and that all inputs are the same crop + variety. Dissimilar inputs
        // can never be merged into one production lot.
        Long refProductId = null;
        Long refVarietyId = null;
        boolean firstInput = true;
        for (String inputId : request.inputLotIds()) {
            Long inputProductId;
            Long inputVarietyId;
            if (inputId.startsWith("PKG-")) {
                com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(inputId)
                        .orElseThrow(() -> new EntityNotFoundException("Input Package", inputId));
                if (pkg.isQuarantined() || pkg.isRecalled()) {
                    throw new InvalidStateTransitionException(
                            "Input package " + inputId + " is quarantined or recalled");
                }
                // Only tested-and-passed inputs may be merged into a batch.
                com.agro.trace.packages.service.PackageTestingGuard.requirePassed(pkg);
                if (pkg.getStatus() != LotStatus.AT_SUPPLIER && pkg.getStatus() != LotStatus.AT_MANUFACTURER) {
                    throw new InvalidStateTransitionException(
                            "Input package " + inputId + " is not ready for manufacturing (current: " + pkg.getStatus()
                                    + "). The manufacturer must scan and receive it first.");
                }
                Lot parent = lotRepository.findByLotId(pkg.getLotId()).orElse(null);
                inputProductId = parent != null ? parent.getProductId() : null;
                inputVarietyId = parent != null ? parent.getVarietyId() : null;
            } else {
                Lot lot = lotRepository.findByLotId(inputId)
                        .orElseThrow(() -> new EntityNotFoundException("Input Lot", inputId));
                if (lot.getStatus() != LotStatus.AT_MANUFACTURER && lot.getStatus() != LotStatus.PACKAGED) {
                    throw new InvalidStateTransitionException(
                            "Input lot " + inputId + " is not in MANUFACTURER state");
                }
                inputProductId = lot.getProductId();
                inputVarietyId = lot.getVarietyId();
            }

            if (inputProductId != null && !inputProductId.equals(request.productId())) {
                throw new BusinessException("DISSIMILAR_INPUTS",
                        "Dissimilar things cannot be mixed together: input " + inputId
                                + " is a different crop than the production lot being created.", 400);
            }
            if (firstInput) {
                refProductId = inputProductId;
                refVarietyId = inputVarietyId;
                firstInput = false;
            } else if (!java.util.Objects.equals(refVarietyId, inputVarietyId)
                    || !java.util.Objects.equals(refProductId, inputProductId)) {
                throw new BusinessException("DISSIMILAR_INPUTS",
                        "Dissimilar things cannot be mixed together: only inputs of the same crop and variety "
                                + "can be merged into one production lot.", 400);
            }
        }

        String mfgLotId = "MFR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        ManufacturerLot mfgLot = new ManufacturerLot();
        mfgLot.setManufacturerLotId(mfgLotId);
        mfgLot.setProductId(request.productId());
        mfgLot.setManufacturerEmployeeUuid(employeeUuid);
        mfgLot.setProductionQuantity(request.productionQuantity());
        mfgLot.setUnit(request.unit());
        mfgLot.setProcessingDate(Instant.now());
        mfgLot.setFacilityName(request.facilityName());
        mfgLot.setStatus(LotStatus.PROCESSED);
        mfgLot.setTestingStatus("NOT_TESTED");

        mfgLot = manufacturerLotRepository.save(mfgLot);

        // Record inputs and consume their QRs. A consumed or foreign QR must
        // fail the merge instead of being silently skipped.
        for (String inputId : request.inputLotIds()) {
            String inputType;
            BigDecimal usedQty;
            String usedUnit;
            if (inputId.startsWith("PKG-")) {
                com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(inputId)
                        .orElseThrow(() -> new EntityNotFoundException("Input Package", inputId));
                BigDecimal available = pkg.getQuantity() != null ? pkg.getQuantity() : BigDecimal.ZERO;
                usedQty = usedQuantity(request.inputQuantities(), inputId, available);
                usedUnit = pkg.getUnit();

                // Already in custody: the package QR is an identity now, not
                // another handover, so its scan life is not spent again.
                qrService.advanceStage(pkg.getQrId(), "MERGED");

                // The machine load did not need the whole sub-lot: the unused
                // remainder is split off with its own fresh QR and stays at the
                // plant, so it can fill a later batch instead of being lost.
                if (usedQty.compareTo(available) < 0) {
                    BigDecimal remainderQty = available.subtract(usedQty);
                    com.agro.trace.packages.domain.Package remainder =
                            new com.agro.trace.packages.domain.Package();
                    String remainderId = "PKG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
                    remainder.setPackageId(remainderId);
                    remainder.setLotId(pkg.getLotId());
                    remainder.setQuantity(remainderQty);
                    remainder.setUnit(pkg.getUnit());
                    remainder.setPackageType(pkg.getPackageType());
                    remainder.setStatus(LotStatus.AT_MANUFACTURER);
                    remainder.setCurrentCustodianUuid(employeeUuid);
                    remainder.setCurrentCustodianRole("MANUFACTURER_EMPLOYEE");
                    remainder.setNodalCenterId(pkg.getNodalCenterId());
                    remainder.setDestinationManufacturerUuid(pkg.getDestinationManufacturerUuid());
                    remainder.setDestinationCity(pkg.getDestinationCity());
                    remainder.setAssignedSupplierUuid(pkg.getAssignedSupplierUuid());
                    remainder.setParentPackageId(pkg.getPackageId());
                    remainder.setTestingStatus(pkg.getTestingStatus());
                    remainder.setNotes("Remainder of " + pkg.getPackageId());
                    remainder = packageRepository.save(remainder);
                    remainder.setQrId(qrService.generateQr("PACKAGE", remainderId, "AT_MANUFACTURER"));
                    packageRepository.save(remainder);

                    traceEventService.recordEvent(
                            ActionType.PACKAGE_SPLIT, "PACKAGE", remainderId,
                            employeeUuid, "MANUFACTURER_EMPLOYEE",
                            pkg.getStatus().name(), LotStatus.AT_MANUFACTURER.name(),
                            latitude, longitude, remainder.getQrId(),
                            "{\"fromPackage\":\"" + pkg.getPackageId()
                                    + "\",\"usedQuantity\":\"" + usedQty + "\"}",
                            null
                    );
                }

                // The consumed record keeps exactly what went into this batch.
                pkg.setQuantity(usedQty);
                pkg.setStatus(LotStatus.PROCESSED);
                pkg.setCurrentCustodianUuid(employeeUuid);
                pkg.setCurrentCustodianRole("MANUFACTURER_EMPLOYEE");
                packageRepository.save(pkg);
                inputType = "PACKAGE";
            } else {
                Lot inputLot = lotRepository.findByLotId(inputId)
                        .orElseThrow(() -> new EntityNotFoundException("Input Lot", inputId));
                BigDecimal available = inputLot.getQuantity() != null
                        ? inputLot.getQuantity() : BigDecimal.ZERO;
                usedQty = usedQuantity(request.inputQuantities(), inputId, available);
                usedUnit = inputLot.getUnit();
                if (usedQty.compareTo(available) < 0) {
                    throw new BusinessException("PARTIAL_LOT_UNSUPPORTED",
                            "Part of lot " + inputId + " cannot be consumed. The lot is received as "
                                    + "packages at the plant - use the package ids so the remainder "
                                    + "keeps its own QR.", 400);
                }
                if (inputLot.getQrId() != null) {
                    qrService.advanceStage(inputLot.getQrId(), "MERGED");
                }
                inputLot.setStatus(LotStatus.PROCESSED);
                lotRepository.save(inputLot);
                inputType = "LOT";
            }

            ManufacturerLotInput input = new ManufacturerLotInput();
            input.setManufacturerLotId(mfgLotId);
            input.setInputLotId(inputId);
            input.setInputType(inputType);
            input.setQuantity(usedQty);
            input.setUnit(usedUnit);
            manufacturerLotInputRepository.save(input);
        }

        // No QR for the batch itself: it is an identity (MFR-...), not a
        // handover credential. Bundles carry the scannable QRs, so no unused
        // batch QR is generated.

        // Trace event — carries the merged input lots and their farmers so
        // the full origin chain stays visible downstream.
        StringBuilder meta = new StringBuilder("{\"inputs\":[");
        boolean firstMeta = true;
        for (String inputId : request.inputLotIds()) {
            String farmerName = "";
            String parentLotId = inputId;
            if (inputId.startsWith("PKG-")) {
                var p = packageRepository.findByPackageId(inputId).orElse(null);
                if (p != null) {
                    parentLotId = p.getLotId();
                    var parent = lotRepository.findByLotId(parentLotId).orElse(null);
                    if (parent != null) {
                        farmerName = userRepository.findByUuid(parent.getFarmerUuid())
                                .map(u -> u.getName() != null ? u.getName() : "").orElse("");
                    }
                }
            } else {
                var parent = lotRepository.findByLotId(inputId).orElse(null);
                if (parent != null) {
                    farmerName = userRepository.findByUuid(parent.getFarmerUuid())
                            .map(u -> u.getName() != null ? u.getName() : "").orElse("");
                }
            }
            if (!firstMeta) meta.append(",");
            firstMeta = false;
            meta.append("{\"inputId\":\"").append(inputId).append("\",\"lotId\":\"")
                    .append(parentLotId).append("\",\"farmerName\":\"")
                    .append(farmerName.replace("\"", "")).append("\"}");
        }
        meta.append("]}");
        traceEventService.recordEvent(
                ActionType.MANUFACTURER_LOT_CREATED, "MANUFACTURER_LOT", mfgLotId,
                employeeUuid, "MANUFACTURER_EMPLOYEE",
                null, LotStatus.PROCESSED.name(),
                latitude, longitude, null, meta.toString()
        );

        // Anchor the merge of the input lots on-chain.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("manufacturerLotId", mfgLotId);
        anchorPayload.put("inputLotIds", String.join(",", request.inputLotIds()));
        anchorPayload.put("productId", mfgLot.getProductId());
        anchorPayload.put("productionQuantity", mfgLot.getProductionQuantity());
        anchorPayload.put("unit", mfgLot.getUnit());
        anchorPayload.put("facilityName", mfgLot.getFacilityName());

        var anchorRef = blockchainAnchorService.anchorLotMerged(
                mfgLotId, employeeUuid, request.inputLotIds().toArray(new String[0]), anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            mfgLot.setBlockchainRef(chainRef);
            mfgLot = manufacturerLotRepository.save(mfgLot);
        }

        log.info("Manufacturer lot created: {} from {} inputs", mfgLotId, request.inputLotIds().size());
        return toResponse(mfgLot);
    }

    @Transactional
    public List<ManufacturerLotResponse.BundleResponse> createBundles(
            String manufacturerLotId, String bundleType, int bundleCount, int itemsPerBundle, String employeeUuid) {
        return createBundles(manufacturerLotId, bundleType, bundleCount, itemsPerBundle, employeeUuid, null, null, null);
    }

    @Transactional
    public List<ManufacturerLotResponse.BundleResponse> createBundles(
            String manufacturerLotId, String bundleType, int bundleCount, int itemsPerBundle, String employeeUuid,
            BigDecimal latitude, BigDecimal longitude, String locationName) {
        ManufacturerLot mfgLot = manufacturerLotRepository.findByManufacturerLotId(manufacturerLotId)
                .orElseThrow(() -> new EntityNotFoundException("ManufacturerLot", manufacturerLotId));

        // BUNDLED is allowed on purpose: a big batch can produce several
        // bundle runs (e.g. one per pallet) instead of a single shot.
        if (mfgLot.getStatus() != LotStatus.PROCESSED
                && mfgLot.getStatus() != LotStatus.MANUFACTURER_TEST_PASSED
                && mfgLot.getStatus() != LotStatus.BUNDLED) {
            throw new InvalidStateTransitionException(
                    "Manufacturer lot must be in PROCESSED/TEST_PASSED/BUNDLED state, current: " + mfgLot.getStatus());
        }
        int itemCount = Math.max(1, itemsPerBundle);

        List<ManufacturerLotResponse.BundleResponse> bundles = new ArrayList<>();

        for (int i = 0; i < bundleCount; i++) {
            String bundleId = "BDL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

            Bundle bundle = new Bundle();
            bundle.setBundleId(bundleId);
            bundle.setManufacturerLotId(manufacturerLotId);
            bundle.setBundleType(bundleType != null ? bundleType : "CARTON");
            bundle.setQuantity(BigDecimal.ONE);
            bundle.setUnit("UNIT");
            bundle.setStatus(LotStatus.BUNDLED);
            bundle.setCurrentCustodianUuid(employeeUuid);
            bundle.setCurrentCustodianRole("MANUFACTURER_EMPLOYEE");

            bundle = bundleRepository.save(bundle);

            String qrId = qrService.generateQr("BUNDLE", bundleId, "BUNDLED");
            // Two authority scans: the distributor receives it, the retailer
            // accepts it. The retailer is the end of the line.
            qrService.renewStage(qrId, "BUNDLED", 2, "DISTRIBUTOR_EMPLOYEE,RETAILER", null);
            bundle.setQrId(qrId);

            // Distinct child QR shared by every numbered item in this bundle.
            // Static by design: customer scans are unlimited until expiry and
            // the QR is never consumed (QrService refuses to consume it).
            String itemQrId = qrService.generateQr("BUNDLE_ITEM", bundleId, "CONSUMER_STATIC");
            bundle.setItemQrId(itemQrId);
            bundle = bundleRepository.save(bundle);

            List<ManufacturerLotResponse.ItemResponse> items = new ArrayList<>();
            for (int n = 1; n <= itemCount; n++) {
                com.agro.trace.bundles.domain.BundleItem item = new com.agro.trace.bundles.domain.BundleItem();
                item.setBundleId(bundleId);
                item.setItemNumber(n);
                item.setItemQrId(itemQrId);
                bundleItemRepository.save(item);
                items.add(new ManufacturerLotResponse.ItemResponse(n, itemQrId));
            }

            bundles.add(new ManufacturerLotResponse.BundleResponse(
                    bundleId, bundleType, BigDecimal.ONE, "UNIT", qrId, itemQrId, LotStatus.BUNDLED, bundle.getCreatedAt(), items));

            traceEventService.recordEvent(
                    ActionType.BUNDLE_CREATED, "BUNDLE", bundleId,
                    employeeUuid, "MANUFACTURER_EMPLOYEE",
                    null, LotStatus.BUNDLED.name(),
                    latitude, longitude, qrId, null, locationName
            );

            // Anchor the bundle on-chain.
            Map<String, Object> anchorPayload = new LinkedHashMap<>();
            anchorPayload.put("bundleId", bundleId);
            anchorPayload.put("manufacturerLotId", manufacturerLotId);
            anchorPayload.put("bundleType", bundle.getBundleType());
            anchorPayload.put("quantity", bundle.getQuantity());
            anchorPayload.put("qrId", qrId);

            var anchorRef = blockchainAnchorService.anchorBundleCreated(
                    bundleId, manufacturerLotId, employeeUuid, anchorPayload);
            String chainRef = blockchainAnchorService.chainRef(anchorRef);
            if (chainRef != null) {
                bundle.setBlockchainRef(chainRef);
                bundle = bundleRepository.save(bundle);
            }
        }

        mfgLot.setStatus(LotStatus.BUNDLED);
        manufacturerLotRepository.save(mfgLot);

        log.info("{} bundles created for manufacturer lot {}", bundleCount, manufacturerLotId);
        return bundles;
    }

    public ManufacturerLotResponse getManufacturerLot(String manufacturerLotId) {
        ManufacturerLot mfgLot = manufacturerLotRepository.findByManufacturerLotId(manufacturerLotId)
                .orElseThrow(() -> new EntityNotFoundException("ManufacturerLot", manufacturerLotId));
        return toResponse(mfgLot);
    }

    /**
     * Origin lineage: each input merged into this production lot, with the
     * farmer it came from at the very beginning of the chain.
     */
    public ManufacturerLotLineageResponse getLineage(String manufacturerLotId) {
        ManufacturerLot mfgLot = manufacturerLotRepository.findByManufacturerLotId(manufacturerLotId)
                .orElseThrow(() -> new EntityNotFoundException("ManufacturerLot", manufacturerLotId));

        var inputs = manufacturerLotInputRepository.findByManufacturerLotId(manufacturerLotId).stream()
                .map(input -> {
                    String inputId = input.getInputLotId();
                    Lot parentLot = null;
                    BigDecimal quantity = null;
                    String unit = null;
                    if (inputId.startsWith("PKG-")) {
                        var pkg = packageRepository.findByPackageId(inputId).orElse(null);
                        if (pkg != null) {
                            quantity = pkg.getQuantity();
                            unit = pkg.getUnit();
                            parentLot = lotRepository.findByLotId(pkg.getLotId()).orElse(null);
                        }
                    } else {
                        parentLot = lotRepository.findByLotId(inputId).orElse(null);
                        if (parentLot != null) {
                            quantity = parentLot.getQuantity();
                            unit = parentLot.getUnit();
                        }
                    }
                    // What this batch actually consumed wins over the input's
                    // full size: a machine load often uses only part of a lot.
                    if (input.getQuantity() != null) quantity = input.getQuantity();
                    if (input.getUnit() != null) unit = input.getUnit();
                    String farmerUuid = parentLot != null ? parentLot.getFarmerUuid() : null;
                    String farmerName = farmerUuid != null
                            ? userRepository.findByUuid(farmerUuid).map(u -> u.getName()).orElse(null)
                            : null;
                    return new ManufacturerLotLineageResponse.InputLineage(
                            inputId,
                            parentLot != null ? parentLot.getLotId() : inputId,
                            farmerName,
                            farmerUuid,
                            quantity,
                            unit,
                            parentLot != null ? parentLot.getOriginAddress() : null);
                })
                .toList();

        return new ManufacturerLotLineageResponse(mfgLot.getManufacturerLotId(), inputs);
    }

    public List<ManufacturerLotResponse> getManufacturerLots(String employeeUuid) {
        return manufacturerLotRepository.findByManufacturerEmployeeUuid(employeeUuid).stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Packages dispatched to this manufacturer: in-transit ones still need a
     * QR scan to receive; AT_MANUFACTURER ones are received and ready to merge.
     */
    public List<com.agro.trace.packages.dto.PackageResponse> getReceivedQueue(String employeeUuid) {
        return packageRepository.findByCurrentCustodianUuidOrderByCreatedAtDesc(
                        employeeUuid, org.springframework.data.domain.Pageable.unpaged())
                .stream()
                .filter(p -> p.getStatus() == LotStatus.IN_TRANSIT
                        || p.getStatus() == LotStatus.AT_MANUFACTURER)
                .map(this::toPackageResponse)
                .toList();
    }

    /**
     * Manufacturer scans the QR the supplier stuck on the sack/can/drum and
     * approves receipt. The transit QR is consumed and a plant-stage QR issued.
     */
    @Transactional
    public com.agro.trace.packages.dto.PackageResponse receivePackage(
            String packageId, String employeeUuid, String qrId,
            BigDecimal latitude, BigDecimal longitude, String locationName) {
        LocationRequirement.require(latitude, longitude, "receive a package at the plant");

        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));

        if (pkg.isQuarantined() || pkg.isRecalled()) {
            throw new InvalidStateTransitionException("Package " + packageId + " cannot be received.");
        }
        com.agro.trace.packages.service.PackageTestingGuard.requirePassed(pkg);
        if (!employeeUuid.equals(pkg.getCurrentCustodianUuid())) {
            throw new InvalidStateTransitionException(
                    "This package was not dispatched to you.");
        }
        if (pkg.getStatus() != LotStatus.IN_TRANSIT) {
            throw new InvalidStateTransitionException(
                    "Package is not awaiting receipt at the plant (current: " + pkg.getStatus() + ").");
        }

        // Carrier OTP gate: the supplier's transfer OTP must have been
        // entered and verified by this manufacturer before scanning counts.
        transferOtpService.requireVerifiedOtp(employeeUuid, packageId);

        String qrToConsume = qrId != null ? qrId : pkg.getQrId();
        if (pkg.getQrId() != null && !pkg.getQrId().equals(qrToConsume)) {
            throw new BusinessException("QR_MISMATCH",
                    "This QR code does not belong to package " + packageId + ".", 400);
        }

        qrService.consumeQr(qrToConsume, employeeUuid, latitude, longitude, "MANUFACTURER_EMPLOYEE");

        qrService.advanceStage(qrToConsume, "AT_MANUFACTURER");
        String newQrId = qrToConsume;
        pkg.setStatus(LotStatus.AT_MANUFACTURER);
        pkg = packageRepository.save(pkg);

        traceEventService.recordEvent(
                ActionType.PACKAGE_RECEIVED, "PACKAGE", packageId,
                employeeUuid, "MANUFACTURER_EMPLOYEE",
                LotStatus.IN_TRANSIT.name(), LotStatus.AT_MANUFACTURER.name(),
                latitude, longitude, newQrId, null, locationName
        );

        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("packageId", packageId);
        anchorPayload.put("lotId", pkg.getLotId());
        anchorPayload.put("toCustodian", employeeUuid);
        anchorPayload.put("quantity", pkg.getQuantity());
        anchorPayload.put("qrId", newQrId);

        var anchorRef = blockchainAnchorService.anchorCustodyTransfer(
                "PACKAGE", packageId, employeeUuid, pkg.getCurrentCustodianUuid(), employeeUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            pkg.setBlockchainRef(chainRef);
            pkg = packageRepository.save(pkg);
        }

        log.info("Package {} received at plant by {}", packageId, employeeUuid);
        return toPackageResponse(pkg);
    }

    /**
     * How much of an input this batch consumes. Absent from the request means
     * the whole input; anything else must be positive and within what exists.
     */
    private BigDecimal usedQuantity(Map<String, BigDecimal> quantities, String inputId,
                                    BigDecimal available) {
        BigDecimal requested = quantities != null ? quantities.get(inputId) : null;
        BigDecimal used = requested != null ? requested : available;
        if (used == null || used.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("INVALID_INPUT_QUANTITY",
                    "The quantity used from " + inputId + " must be greater than zero.", 400);
        }
        if (available != null && used.compareTo(available) > 0) {
            throw new BusinessException("INPUT_QUANTITY_EXCEEDED",
                    "Only " + available + " is available from " + inputId + ".", 400);
        }
        return used;
    }

    public com.agro.trace.packages.dto.PackageResponse getPackage(String packageId) {
        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));
        return toPackageResponse(pkg);
    }

    private com.agro.trace.packages.dto.PackageResponse toPackageResponse(
            com.agro.trace.packages.domain.Package pkg) {
        return new com.agro.trace.packages.dto.PackageResponse(
                pkg.getPackageId(), pkg.getLotId(), pkg.getQuantity(), pkg.getUnit(),
                pkg.getPackageType(), pkg.getStatus(), pkg.getCurrentCustodianUuid(),
                pkg.getCurrentCustodianRole(), pkg.getQrId(), pkg.getNodalCenterId(), pkg.getRelayDestinationId(),
                pkg.getTestingStatus(),
                pkg.isQuarantined(), pkg.isRecalled(), pkg.getNotes(), pkg.getCreatedAt(),
                pkg.getDestinationManufacturerUuid(), pkg.getDestinationCity(),
                pkg.getAssignedSupplierUuid(), null, false);
    }

    private ManufacturerLotResponse toResponse(ManufacturerLot mfgLot) {
        List<String> inputIds = manufacturerLotInputRepository
                .findByManufacturerLotId(mfgLot.getManufacturerLotId()).stream()
                .map(ManufacturerLotInput::getInputLotId)
                .toList();

        List<ManufacturerLotResponse.BundleResponse> bundles = bundleRepository
                .findByManufacturerLotId(mfgLot.getManufacturerLotId()).stream()
                .map(b -> {
                    var items = bundleItemRepository.findByBundleIdOrderByItemNumberAsc(b.getBundleId()).stream()
                            .map(it -> new ManufacturerLotResponse.ItemResponse(it.getItemNumber(), it.getItemQrId()))
                            .toList();
                    return new ManufacturerLotResponse.BundleResponse(
                            b.getBundleId(), b.getBundleType(), b.getQuantity(), b.getUnit(),
                            b.getQrId(), b.getItemQrId(), b.getStatus(), b.getCreatedAt(), items);
                })
                .toList();

        return new ManufacturerLotResponse(
                mfgLot.getManufacturerLotId(), mfgLot.getProductId(),
                mfgLot.getManufacturerEmployeeUuid(), mfgLot.getProductionQuantity(),
                mfgLot.getUnit(), mfgLot.getFacilityName(), mfgLot.getStatus(),
                mfgLot.getTestingStatus(), mfgLot.getQrId(), inputIds,
                mfgLot.isRecalled(), null, mfgLot.getCreatedAt(), bundles
        );
    }
}