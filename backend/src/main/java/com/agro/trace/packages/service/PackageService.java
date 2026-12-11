package com.agro.trace.packages.service;

import com.agro.trace.blockchain.BlockchainAnchorService;
import com.agro.trace.common.domain.ActionType;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.dto.PagedResponse;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.common.exception.InvalidStateTransitionException;
import com.agro.trace.common.validation.LocationRequirement;
import com.agro.trace.lots.domain.Lot;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.packages.dto.PackageResponse;
import com.agro.trace.packages.dto.PackageSplitRequest;
import com.agro.trace.qr.service.QrService;
import com.agro.trace.traceability.service.TraceEventService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PackageService {

    private final com.agro.trace.packages.repository.PackageRepository packageRepository;
    private final LotRepository lotRepository;
    private final QrService qrService;
    private final TraceEventService traceEventService;
    private final BlockchainAnchorService blockchainAnchorService;

    @Transactional
    public List<PackageResponse> splitLot(String lotId, PackageSplitRequest request, String agentUuid) {
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));

        if (lot.getStatus() != LotStatus.ACCEPTED && lot.getStatus() != LotStatus.AT_NODAL_CENTER) {
            throw new InvalidStateTransitionException("Lot must be in ACCEPTED or AT_NODAL_CENTER state to split");
        }

        // An empty request means "use the trade's standard sack sizes".
        List<BigDecimal> quantities = request.quantities();
        if (quantities == null || quantities.isEmpty()) {
            quantities = StandardPackaging.breakdown(lot.getQuantity(), lot.getUnit());
        }
        if (quantities.isEmpty()) {
            throw new BusinessException("PACKAGE_PLAN_EMPTY", "No package sizes could be derived for this lot");
        }

        BigDecimal totalQuantity = quantities.stream()
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (totalQuantity.compareTo(lot.getQuantity()) > 0) {
            throw new BusinessException("QUANTITY_MISMATCH",
                    "Sum of package quantities (" + totalQuantity + ") exceeds lot quantity (" + lot.getQuantity() + ")");
        }

        List<com.agro.trace.packages.domain.Package> packages = new ArrayList<>();

        for (BigDecimal qty : quantities) {
            String packageId = "PKG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

            com.agro.trace.packages.domain.Package pkg = new com.agro.trace.packages.domain.Package();
            pkg.setPackageId(packageId);
            pkg.setLotId(lotId);
            pkg.setQuantity(qty);
            pkg.setUnit(lot.getUnit());
            pkg.setPackageType(request.packageType() != null ? request.packageType() : "STANDARD");
            pkg.setStatus(LotStatus.AT_NODAL_CENTER);
            pkg.setCurrentCustodianUuid(agentUuid);
            pkg.setCurrentCustodianRole("NODAL_CENTER_AGENT");
            pkg.setNotes(request.notes());

            pkg = packageRepository.save(pkg);

            // Generate QR for the package
            String qrId = qrService.generateQr("PACKAGE", packageId, "AT_NODAL_CENTER");
            pkg.setQrId(qrId);
            pkg = packageRepository.save(pkg);

            packages.add(pkg);

            // Trace event
            traceEventService.recordEvent(
                    ActionType.PACKAGE_SPLIT, "PACKAGE", packageId,
                    agentUuid, "NODAL_CENTER_AGENT",
                    null, LotStatus.AT_NODAL_CENTER.name(),
                    null, null, qrId, null
            );
        }

        // Update lot status
        lot.setStatus(LotStatus.PACKAGED);
        lotRepository.save(lot);

        log.info("Lot {} split into {} packages by {}", lotId, packages.size(), agentUuid);
        return packages.stream().map(this::toResponse).toList();
    }

    @Transactional
    public PackageResponse verifyPackage(String packageId, String agentUuid, BigDecimal latitude, BigDecimal longitude,
                                         String qrId, String rotatingCode) {
        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));

        // Consume QR

        // BLOCK if package is quarantined or recalled
        if (pkg.isQuarantined()) {
            throw new com.agro.trace.common.exception.InvalidStateTransitionException(
                    "Package " + packageId + " is QUARANTINED. Cannot proceed.");
        }
        if (pkg.isRecalled()) {
            throw new com.agro.trace.common.exception.InvalidStateTransitionException(
                    "Package " + packageId + " is RECALLED. Cannot proceed.");
        }

        // Only a package sitting at a nodal centre can be picked up, and only
        // by a different custodian holding its current QR.
        if (pkg.getStatus() != LotStatus.AT_NODAL_CENTER) {
            throw new InvalidStateTransitionException(
                    "Package " + packageId + " is not at a nodal centre (current: " + pkg.getStatus() + ").");
        }
        if (agentUuid.equals(pkg.getCurrentCustodianUuid())) {
            throw new InvalidStateTransitionException(
                    "Package " + packageId + " is already in your custody.");
        }

        String qrToConsume = qrId != null ? qrId : pkg.getQrId();
        if (pkg.getQrId() != null && !pkg.getQrId().equals(qrToConsume)) {
            throw new BusinessException("QR_MISMATCH",
                    "This QR code does not belong to package " + packageId + ".", 400);
        }

        LocationRequirement.require(latitude, longitude, "receive a package");

        String previousCustodian = pkg.getCurrentCustodianUuid();
        String previousRole = pkg.getCurrentCustodianRole();
        LotStatus previousStatus = pkg.getStatus();

        qrService.consumeQr(qrToConsume, agentUuid, latitude, longitude, rotatingCode, "SUPPLIER");

        pkg.setStatus(LotStatus.AT_SUPPLIER);
        pkg.setCurrentCustodianUuid(agentUuid);
        pkg.setCurrentCustodianRole("SUPPLIER");

        // Generate new QR
        String newQrId = qrService.generateQr("PACKAGE", packageId, "AT_SUPPLIER");
        pkg.setQrId(newQrId);
        pkg = packageRepository.save(pkg);

        traceEventService.recordEvent(
                ActionType.PACKAGE_VERIFIED, "PACKAGE", packageId,
                agentUuid, "SUPPLIER",
                previousStatus.name(), LotStatus.AT_SUPPLIER.name(),
                latitude, longitude, newQrId, null
        );

        // Anchor the handover to the supplier on-chain.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("packageId", packageId);
        anchorPayload.put("lotId", pkg.getLotId());
        anchorPayload.put("fromCustodian", previousCustodian);
        anchorPayload.put("fromRole", previousRole);
        anchorPayload.put("toCustodian", agentUuid);
        anchorPayload.put("quantity", pkg.getQuantity());
        anchorPayload.put("qrId", newQrId);

        var anchorRef = blockchainAnchorService.anchorCustodyTransfer(
                "PACKAGE", packageId, agentUuid, previousCustodian, agentUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            pkg.setBlockchainRef(chainRef);
            pkg = packageRepository.save(pkg);
        }

        log.info("Package {} received by supplier {}", packageId, agentUuid);
        return toResponse(pkg);
    }

    public PackageResponse getPackage(String packageId) {
        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));
        return toResponse(pkg);
    }

    public List<PackageResponse> getLotPackages(String lotId) {
        return packageRepository.findByLotId(lotId).stream()
                .map(this::toResponse)
                .toList();
    }

    /** Preview of the standard sack/can sizes for a lot, before splitting. */
    public List<BigDecimal> packagingPlan(String lotId) {
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));
        return StandardPackaging.breakdown(lot.getQuantity(), lot.getUnit());
    }

    /**
     * Packages currently held by a custodian (e.g. the supplier's desk).
     */
    public PagedResponse<PackageResponse> getCustodianPackages(String custodianUuid, Pageable pageable) {
        Page<com.agro.trace.packages.domain.Package> packages =
                packageRepository.findByCurrentCustodianUuidOrderByCreatedAtDesc(custodianUuid, pageable);
        return PagedResponse.from(packages.map(this::toResponse));
    }

    /**
     * Packages waiting at a nodal centre that a supplier can collect.
     */
    public PagedResponse<PackageResponse> getAvailableAtNodalCenter(Pageable pageable) {
        Page<com.agro.trace.packages.domain.Package> packages =
                packageRepository.findByStatusAndQuarantinedFalseAndRecalledFalseOrderByCreatedAtAsc(
                        LotStatus.AT_NODAL_CENTER, pageable);
        return PagedResponse.from(packages.map(this::toResponse));
    }

    private PackageResponse toResponse(com.agro.trace.packages.domain.Package pkg) {
        return new PackageResponse(
                pkg.getPackageId(),
                pkg.getLotId(),
                pkg.getQuantity(),
                pkg.getUnit(),
                pkg.getPackageType(),
                pkg.getStatus(),
                pkg.getCurrentCustodianUuid(),
                pkg.getCurrentCustodianRole(),
                pkg.getQrId(),
                pkg.getTestingStatus(),
                pkg.isQuarantined(),
                pkg.isRecalled(),
                pkg.getNotes(),
                pkg.getCreatedAt()
        );
    }
}