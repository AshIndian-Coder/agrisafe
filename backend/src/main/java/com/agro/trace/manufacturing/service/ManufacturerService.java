package com.agro.trace.manufacturing.service;

import com.agro.trace.blockchain.BlockchainAnchorService;
import com.agro.trace.bundles.domain.Bundle;
import com.agro.trace.bundles.repository.BundleRepository;
import com.agro.trace.common.domain.ActionType;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.common.exception.InvalidStateTransitionException;
import com.agro.trace.common.validation.LocationRequirement;
import com.agro.trace.lots.domain.Lot;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.manufacturing.domain.ManufacturerLot;
import com.agro.trace.manufacturing.domain.ManufacturerLotInput;
import com.agro.trace.manufacturing.dto.ManufacturerLotCreateRequest;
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
    private final QrService qrService;
    private final TraceEventService traceEventService;
    private final BlockchainAnchorService blockchainAnchorService;

    @Transactional
    public ManufacturerLotResponse createManufacturerLot(ManufacturerLotCreateRequest request, String employeeUuid,
                                                         BigDecimal latitude, BigDecimal longitude) {
        LocationRequirement.require(latitude, longitude, "create a production lot");

        // Verify every input exists and is in a state the plant can consume.
        for (String inputId : request.inputLotIds()) {
            if (inputId.startsWith("PKG-")) {
                com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(inputId)
                        .orElseThrow(() -> new EntityNotFoundException("Input Package", inputId));
                if (pkg.isQuarantined() || pkg.isRecalled()) {
                    throw new InvalidStateTransitionException(
                            "Input package " + inputId + " is quarantined or recalled");
                }
                if (pkg.getStatus() != LotStatus.AT_SUPPLIER) {
                    throw new InvalidStateTransitionException(
                            "Input package " + inputId + " is not with the supplier (current: " + pkg.getStatus() + ")");
                }
            } else {
                Lot lot = lotRepository.findByLotId(inputId)
                        .orElseThrow(() -> new EntityNotFoundException("Input Lot", inputId));
                if (lot.getStatus() != LotStatus.AT_MANUFACTURER && lot.getStatus() != LotStatus.PACKAGED) {
                    throw new InvalidStateTransitionException(
                            "Input lot " + inputId + " is not in MANUFACTURER state");
                }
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
            if (inputId.startsWith("PKG-")) {
                com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(inputId)
                        .orElseThrow(() -> new EntityNotFoundException("Input Package", inputId));
                qrService.consumeQr(pkg.getQrId(), employeeUuid, latitude, longitude);
                pkg.setStatus(LotStatus.PROCESSED);
                pkg.setCurrentCustodianUuid(employeeUuid);
                pkg.setCurrentCustodianRole("MANUFACTURER_EMPLOYEE");
                packageRepository.save(pkg);
                inputType = "PACKAGE";
            } else {
                Lot inputLot = lotRepository.findByLotId(inputId)
                        .orElseThrow(() -> new EntityNotFoundException("Input Lot", inputId));
                if (inputLot.getQrId() != null) {
                    qrService.consumeQr(inputLot.getQrId(), employeeUuid, latitude, longitude);
                }
                inputLot.setStatus(LotStatus.PROCESSED);
                lotRepository.save(inputLot);
                inputType = "LOT";
            }

            ManufacturerLotInput input = new ManufacturerLotInput();
            input.setManufacturerLotId(mfgLotId);
            input.setInputLotId(inputId);
            input.setInputType(inputType);
            manufacturerLotInputRepository.save(input);
        }

        // Generate QR
        String qrId = qrService.generateQr("MANUFACTURER_LOT", mfgLotId, "PROCESSED");
        mfgLot.setQrId(qrId);
        mfgLot = manufacturerLotRepository.save(mfgLot);

        // Trace event
        traceEventService.recordEvent(
                ActionType.MANUFACTURER_LOT_CREATED, "MANUFACTURER_LOT", mfgLotId,
                employeeUuid, "MANUFACTURER_EMPLOYEE",
                null, LotStatus.PROCESSED.name(),
                latitude, longitude, qrId, null
        );

        // Anchor the merge of the input lots on-chain.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("manufacturerLotId", mfgLotId);
        anchorPayload.put("inputLotIds", String.join(",", request.inputLotIds()));
        anchorPayload.put("productId", mfgLot.getProductId());
        anchorPayload.put("productionQuantity", mfgLot.getProductionQuantity());
        anchorPayload.put("unit", mfgLot.getUnit());
        anchorPayload.put("facilityName", mfgLot.getFacilityName());
        anchorPayload.put("qrId", qrId);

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
            String manufacturerLotId, String bundleType, int bundleCount, String employeeUuid) {
        ManufacturerLot mfgLot = manufacturerLotRepository.findByManufacturerLotId(manufacturerLotId)
                .orElseThrow(() -> new EntityNotFoundException("ManufacturerLot", manufacturerLotId));

        if (mfgLot.getStatus() != LotStatus.PROCESSED && mfgLot.getStatus() != LotStatus.MANUFACTURER_TEST_PASSED) {
            throw new InvalidStateTransitionException(
                    "Manufacturer lot must be in PROCESSED/TEST_PASSED state, current: " + mfgLot.getStatus());
        }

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
            bundle.setQrId(qrId);
            bundle = bundleRepository.save(bundle);

            bundles.add(new ManufacturerLotResponse.BundleResponse(
                    bundleId, bundleType, BigDecimal.ONE, "UNIT", qrId, LotStatus.BUNDLED, bundle.getCreatedAt()));

            traceEventService.recordEvent(
                    ActionType.BUNDLE_CREATED, "BUNDLE", bundleId,
                    employeeUuid, "MANUFACTURER_EMPLOYEE",
                    null, LotStatus.BUNDLED.name(),
                    null, null, qrId, null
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

    public List<ManufacturerLotResponse> getManufacturerLots(String employeeUuid) {
        return manufacturerLotRepository.findByManufacturerEmployeeUuid(employeeUuid).stream()
                .map(this::toResponse)
                .toList();
    }

    private ManufacturerLotResponse toResponse(ManufacturerLot mfgLot) {
        List<String> inputIds = manufacturerLotInputRepository
                .findByManufacturerLotId(mfgLot.getManufacturerLotId()).stream()
                .map(ManufacturerLotInput::getInputLotId)
                .toList();

        List<ManufacturerLotResponse.BundleResponse> bundles = bundleRepository
                .findByManufacturerLotId(mfgLot.getManufacturerLotId()).stream()
                .map(b -> new ManufacturerLotResponse.BundleResponse(
                        b.getBundleId(), b.getBundleType(), b.getQuantity(), b.getUnit(),
                        b.getQrId(), b.getStatus(), b.getCreatedAt()))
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