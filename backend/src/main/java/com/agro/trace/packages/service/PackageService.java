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
    private final com.agro.trace.users.repository.UserRepository userRepository;
    private final com.agro.trace.routing.service.NodalRoutingService nodalRoutingService;
    private final com.agro.trace.organizations.repository.OrganizationRepository organizationRepository;
    private final com.agro.trace.routing.service.NearestAgentService nearestAgentService;
    private final com.agro.trace.transfers.service.TransferOtpService transferOtpService;
    private final com.agro.trace.testing.service.TestRequestService testRequestService;

    @Transactional
    public List<PackageResponse> splitLot(String lotId, PackageSplitRequest request, String agentUuid) {
        return splitLot(lotId, request, agentUuid, null, null, null);
    }

    @Transactional
    public List<PackageResponse> splitLot(String lotId, PackageSplitRequest request, String agentUuid,
                                          BigDecimal latitude, BigDecimal longitude, String locationName) {
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));

        // Packages may only be generated after the lot has been received at
        // the nodal centre: load OTP verified, agent QR scanned, receipt
        // confirmed (which moves the lot to AT_NODAL_CENTER).
        if (lot.getStatus() != LotStatus.AT_NODAL_CENTER) {
            throw new InvalidStateTransitionException(
                    "Lot must be received at the nodal centre before packages can be generated "
                            + "(current: " + lot.getStatus() + "). Verify the load OTP, scan the agent QR "
                            + "and confirm receipt first.");
        }

        // The destination plant must be known before sub-lots are generated:
        // every package inherits it (and its assigned supplier) from the lot.
        if (lot.getDestinationManufacturerUuid() == null || lot.getDestinationManufacturerUuid().isBlank()) {
            throw new BusinessException("DESTINATION_REQUIRED",
                    "Set the destination manufacturer for this lot before generating packages.", 400);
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
            pkg.setNodalCenterId(lot.getAssignedCenterId());
            pkg.setDestinationManufacturerUuid(lot.getDestinationManufacturerUuid());
            pkg.setDestinationCity(lot.getDestinationCity());
            pkg.setAssignedSupplierUuid(assignLeastLoadedSupplier(lot.getAssignedCenterId()));
            pkg.setNotes(request.notes());

            pkg = packageRepository.save(pkg);

            // Generate QR for the package. Base life: one scan by the tester,
            // one by the manufacturer; a relay centre adds its own two.
            // Suppliers are carriers and scan for free.
            String qrId = qrService.generateQr("PACKAGE", packageId, "AT_NODAL_CENTER");
            qrService.renewStage(qrId, "AT_NODAL_CENTER", 2,
                    "TESTING_AGENT,MANUFACTURER_EMPLOYEE,NODAL_CENTER_AGENT", "SUPPLIER");
            pkg.setQrId(qrId);
            pkg = packageRepository.save(pkg);

            packages.add(pkg);

            // Trace event
            traceEventService.recordEvent(
                    ActionType.PACKAGE_SPLIT, "PACKAGE", packageId,
                    agentUuid, "NODAL_CENTER_AGENT",
                    null, LotStatus.AT_NODAL_CENTER.name(),
                    latitude, longitude, qrId, null, locationName
            );

            // Work-order for the testing bench at this centre.
            testRequestService.request(packageId, lot.getAssignedCenterId(), agentUuid);
        }

        // Update lot status
        lot.setStatus(LotStatus.PACKAGED);
        lotRepository.save(lot);

        log.info("Lot {} split into {} packages by {}", lotId, packages.size(), agentUuid);
        return packages.stream().map(this::toResponse).toList();
    }

    @Transactional
    public PackageResponse verifyPackage(String packageId, String agentUuid, BigDecimal latitude, BigDecimal longitude,
                                         String locationName) {
        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));

        // BLOCK if package is quarantined or recalled
        if (pkg.isQuarantined()) {
            throw new com.agro.trace.common.exception.InvalidStateTransitionException(
                    "Package " + packageId + " is QUARANTINED. Cannot proceed.");
        }
        if (pkg.isRecalled()) {
            throw new com.agro.trace.common.exception.InvalidStateTransitionException(
                    "Package " + packageId + " is RECALLED. Cannot proceed.");
        }
        // Untested goods never leave the nodal centre.
        PackageTestingGuard.requirePassed(pkg);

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
        LocationRequirement.require(latitude, longitude, "receive a package");

        String previousCustodian = pkg.getCurrentCustodianUuid();
        String previousRole = pkg.getCurrentCustodianRole();
        LotStatus previousStatus = pkg.getStatus();

        // The supplier is a carrier: no QR scan here. The package QR stays
        // with the goods and is spent by the receiver at the plant.
        if (pkg.getQrId() != null) {
            qrService.advanceStage(pkg.getQrId(), "AT_SUPPLIER");
        }

        pkg.setStatus(LotStatus.AT_SUPPLIER);
        pkg.setCurrentCustodianUuid(agentUuid);
        pkg.setCurrentCustodianRole("SUPPLIER");

        pkg = packageRepository.save(pkg);

        traceEventService.recordEvent(
                ActionType.PACKAGE_VERIFIED, "PACKAGE", packageId,
                agentUuid, "SUPPLIER",
                previousStatus.name(), LotStatus.AT_SUPPLIER.name(),
                latitude, longitude, pkg.getQrId(), null, locationName
        );

        // Anchor the handover to the supplier on-chain.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("packageId", packageId);
        anchorPayload.put("lotId", pkg.getLotId());
        anchorPayload.put("fromCustodian", previousCustodian);
        anchorPayload.put("fromRole", previousRole);
        anchorPayload.put("toCustodian", agentUuid);
        anchorPayload.put("quantity", pkg.getQuantity());
        anchorPayload.put("qrId", pkg.getQrId());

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

    /** Manufacturers a supplier can dispatch custody to. */
    public List<com.agro.trace.users.domain.User> listManufacturers() {
        return userRepository.findByUserType(com.agro.trace.users.domain.UserType.MANUFACTURER_EMPLOYEE);
    }

    /**
     * Supplier sends a package to a manufacturer: the supplier's current QR
     * is consumed, a fresh QR is generated for the manufacturer to scan on
     * arrival (the supplier sticks/prints it on the sack/can/drum), and
     * custody is assigned to that manufacturer in transit.
     */
    @Transactional
    public PackageResponse dispatchToManufacturer(String packageId, String supplierUuid,
                                                  String manufacturerUuid,
                                                  BigDecimal latitude, BigDecimal longitude, String locationName) {
        LocationRequirement.require(latitude, longitude, "dispatch a package to a manufacturer");

        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));

        if (pkg.isQuarantined() || pkg.isRecalled()) {
            throw new InvalidStateTransitionException("Package " + packageId + " cannot be dispatched.");
        }
        PackageTestingGuard.requirePassed(pkg);
        if (!supplierUuid.equals(pkg.getCurrentCustodianUuid())) {
            throw new InvalidStateTransitionException("Only the current custodian can dispatch this package.");
        }
        if (pkg.getStatus() != LotStatus.AT_SUPPLIER) {
            throw new InvalidStateTransitionException(
                    "Package must be with the supplier to dispatch (current: " + pkg.getStatus() + ").");
        }
        var manufacturer = userRepository.findByUuid(manufacturerUuid)
                .orElseThrow(() -> new EntityNotFoundException("Manufacturer", manufacturerUuid));
        if (manufacturer.getUserType() != com.agro.trace.users.domain.UserType.MANUFACTURER_EMPLOYEE) {
            throw new BusinessException("INVALID_MANUFACTURER",
                    "Selected user is not a manufacturer employee.", 400);
        }

        LotStatus previousStatus = pkg.getStatus();

        // The supplier does not scan: the plant spends the remaining scan
        // life when it receives the package. Only the stage label moves.
        String transitQrId = pkg.getQrId();
        if (transitQrId != null) {
            qrService.advanceStage(transitQrId, "SENT_TO_MANUFACTURER");
        }

        pkg.setStatus(LotStatus.IN_TRANSIT);
        pkg.setCurrentCustodianUuid(manufacturerUuid);
        pkg.setCurrentCustodianRole("MANUFACTURER_EMPLOYEE");
        pkg = packageRepository.save(pkg);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "PACKAGE", packageId,
                supplierUuid, "SUPPLIER",
                previousStatus.name(), LotStatus.IN_TRANSIT.name(),
                latitude, longitude, transitQrId,
                "{\"toManufacturerUuid\":\"" + manufacturerUuid + "\"}", locationName
        );

        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("packageId", packageId);
        anchorPayload.put("lotId", pkg.getLotId());
        anchorPayload.put("fromCustodian", supplierUuid);
        anchorPayload.put("toCustodian", manufacturerUuid);
        anchorPayload.put("toRole", "MANUFACTURER_EMPLOYEE");
        anchorPayload.put("quantity", pkg.getQuantity());
        anchorPayload.put("qrId", transitQrId);

        var anchorRef = blockchainAnchorService.anchorCustodyTransfer(
                "PACKAGE", packageId, supplierUuid, supplierUuid, manufacturerUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            pkg.setBlockchainRef(chainRef);
            pkg = packageRepository.save(pkg);
        }

        log.info("Package {} dispatched by supplier {} to manufacturer {} (qr {})",
                packageId, supplierUuid, manufacturerUuid, transitQrId);
        return toResponse(pkg);
    }

    /**
     * Supplier sends the package on its next leg, following the destination
     * the nodal centre set for it. Within 200&nbsp;km of the plant this is a
     * single direct chain to the manufacturer. Beyond that, the package
     * relays centre-to-centre along the shortest planned route (legs of at
     * most 200&nbsp;km), is re-tested at every hop, and the same assigned
     * supplier carries it onward leg by leg.
     */
    @Transactional
    public PackageResponse dispatchNextLeg(String packageId, String supplierUuid, String manufacturerUuid,
                                           BigDecimal latitude, BigDecimal longitude, String locationName) {
        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));

        PackageTestingGuard.requirePassed(pkg);

        // The nodal centre's destination wins when no explicit target is given.
        String effectiveManufacturerUuid =
                manufacturerUuid != null && !manufacturerUuid.isBlank()
                        ? manufacturerUuid
                        : pkg.getDestinationManufacturerUuid();
        if (effectiveManufacturerUuid == null || effectiveManufacturerUuid.isBlank()) {
            throw new BusinessException("DESTINATION_REQUIRED",
                    "No destination manufacturer is set for this package. "
                            + "The nodal centre sets it when the lot is received.", 400);
        }
        manufacturerUuid = effectiveManufacturerUuid;

        double[] dest = resolveDestinationCoords(manufacturerUuid, pkg.getDestinationCity());

        String fromCenterId = pkg.getNodalCenterId();
        var plan = (dest != null && fromCenterId != null)
                ? nodalRoutingService.planRoute(fromCenterId, dest[0], dest[1])
                : new com.agro.trace.routing.service.NodalRoutingService.RoutePlan(true, -1, java.util.List.of(), "UNKNOWN");

        if (plan.direct()) {
            // Within direct range of the plant (or routing unknown): deliver.
            return dispatchToManufacturer(packageId, supplierUuid, manufacturerUuid, latitude, longitude, locationName);
        }

        var hop = nearestAgentService.findById(plan.viaCentreIds().get(0));
        if (hop == null) {
            return dispatchToManufacturer(packageId, supplierUuid, manufacturerUuid, latitude, longitude, locationName);
        }
        LocationRequirement.require(latitude, longitude, "dispatch a package to the next nodal centre");
        if (!supplierUuid.equals(pkg.getCurrentCustodianUuid())) {
            throw new InvalidStateTransitionException("Only the current custodian can dispatch this package.");
        }
        if (pkg.getStatus() != LotStatus.AT_SUPPLIER) {
            throw new InvalidStateTransitionException(
                    "Package must be with the supplier to relay (current: " + pkg.getStatus() + ").");
        }

        String nodalAgentUuid = nodalRoutingService.leastLoadedNodalAgent();
        if (nodalAgentUuid == null) {
            throw new BusinessException("NO_NODAL_AGENT", "No nodal centre agent is available to receive the relay.", 400);
        }

        // Rotate the secret on the same printed QR for the next centre.
        String relayQrId = pkg.getQrId();
        if (relayQrId != null) {
            qrService.consumeQr(relayQrId, supplierUuid, latitude, longitude, "SUPPLIER");
            qrService.advanceStage(relayQrId, "RELAY_TO_NODAL");
        }

        LotStatus previousStatus = pkg.getStatus();
        pkg.setStatus(LotStatus.IN_TRANSIT);
        pkg.setCurrentCustodianUuid(nodalAgentUuid);
        pkg.setCurrentCustodianRole("NODAL_CENTER_AGENT");
        pkg.setRelayDestinationId(hop.getCenterId());
        pkg = packageRepository.save(pkg);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "PACKAGE", packageId,
                supplierUuid, "SUPPLIER",
                previousStatus.name(), LotStatus.IN_TRANSIT.name(),
                latitude, longitude, relayQrId,
                "{\"toNodalCenterId\":\"" + hop.getCenterId() + "\",\"toNodalAgentUuid\":\"" + nodalAgentUuid + "\"}",
                locationName
        );

        log.info("Package {} relayed by {} from {} towards {} ({})",
                packageId, supplierUuid, fromCenterId, hop.getCenterId(), hop.getCity());
        return toResponse(pkg);
    }

    /**
     * Nodal centre scans the relay QR on arrival: custody is stamped, a fresh
     * nodal QR is issued, and the package re-enters the testing queue so it
     * is re-tested at this centre before moving on.
     */
    @Transactional
    public PackageResponse receiveRelay(String packageId, String nodalAgentUuid, String qrId,
                                        BigDecimal latitude, BigDecimal longitude, String locationName) {
        LocationRequirement.require(latitude, longitude, "receive a relayed package");

        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));

        if (pkg.isQuarantined() || pkg.isRecalled()) {
            throw new InvalidStateTransitionException("Package " + packageId + " cannot be received.");
        }
        if (pkg.getStatus() != LotStatus.IN_TRANSIT || pkg.getRelayDestinationId() == null) {
            throw new InvalidStateTransitionException(
                    "Package " + packageId + " is not a relay arrival (current: " + pkg.getStatus() + ").");
        }

        // Carrier OTP gate before the relay QR scan counts.
        transferOtpService.requireVerifiedOtp(nodalAgentUuid, packageId);

        String qrToConsume = qrId != null ? qrId : pkg.getQrId();
        if (pkg.getQrId() != null && !pkg.getQrId().equals(qrToConsume)) {
            throw new BusinessException("QR_MISMATCH",
                    "This QR code does not belong to package " + packageId + ".", 400);
        }

        LotStatus previousStatus = pkg.getStatus();
        qrService.consumeQr(qrToConsume, nodalAgentUuid, latitude, longitude, "NODAL_CENTER_AGENT");

        qrService.advanceStage(qrToConsume, "AT_NODAL_CENTER");
        // A relay centre brings its own two scans (its nodal agent + tester).
        qrService.addScanLife(qrToConsume, 2);
        String newQrId = qrToConsume;
        pkg.setStatus(LotStatus.AT_NODAL_CENTER);
        pkg.setCurrentCustodianUuid(nodalAgentUuid);
        pkg.setCurrentCustodianRole("NODAL_CENTER_AGENT");
        pkg.setNodalCenterId(pkg.getRelayDestinationId());
        pkg.setRelayDestinationId(null);
        // Re-test at every hop: back into the testing queue.
        pkg.setTestingStatus("NOT_TESTED");
        testRequestService.request(packageId, pkg.getNodalCenterId(), nodalAgentUuid);
        // Every relay junction gets a carrier: rotate to the least-loaded
        // supplier for the next leg (the previous carrier just finished one).
        String nextCarrier = assignLeastLoadedSupplier(pkg.getNodalCenterId());
        if (nextCarrier != null && !nextCarrier.equals(pkg.getAssignedSupplierUuid())) {
            pkg.setAssignedSupplierUuid(nextCarrier);
        }
        pkg = packageRepository.save(pkg);

        traceEventService.recordEvent(
                ActionType.PACKAGE_RECEIVED, "PACKAGE", packageId,
                nodalAgentUuid, "NODAL_CENTER_AGENT",
                previousStatus.name(), LotStatus.AT_NODAL_CENTER.name(),
                latitude, longitude, newQrId, null, locationName
        );

        log.info("Relay package {} received at {} by {}", packageId, pkg.getNodalCenterId(), nodalAgentUuid);
        return toResponse(pkg);
    }

    /** Packages relayed towards a nodal centre and still in transit. */
    public List<PackageResponse> listRelayIncoming() {
        return packageRepository.findByStatusAndQuarantinedFalseAndRecalledFalseOrderByCreatedAtAsc(
                        LotStatus.IN_TRANSIT, org.springframework.data.domain.Pageable.unpaged())
                .stream()
                .filter(p -> p.getRelayDestinationId() != null)
                .map(this::toResponse)
                .toList();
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

    /**
     * Packages stopped at a centre (quarantined or failed/held), scoped to the
     * agent's centre when they have one. This is the "blocked at this centre"
     * desk, so a failed package never silently disappears.
     */
    public List<PackageResponse> getBlockedPackages(String agentUuid) {
        String centerId = userRepository.findByUuid(agentUuid)
                .map(com.agro.trace.users.domain.User::getBaseCenterId)
                .orElse(null);
        return packageRepository.findBlocked().stream()
                .filter(p -> centerId == null || centerId.equals(p.getNodalCenterId()))
                .map(this::toResponse)
                .toList();
    }

    /**
     * Packed lots desk: every lot that has been split into packages at a
     * nodal centre, each with its child packages and their QRs. Packages
     * point back at their parent lot id.
     */
    public List<com.agro.trace.packages.dto.PackedLotResponse> getPackedLots() {
        var byLot = new java.util.LinkedHashMap<String, List<com.agro.trace.packages.domain.Package>>();
        for (var pkg : packageRepository.findByNodalCenterIdNotNullOrderByCreatedAtDesc()) {
            byLot.computeIfAbsent(pkg.getLotId(), k -> new ArrayList<>()).add(pkg);
        }
        return byLot.entrySet().stream()
                .map(e -> lotRepository.findByLotId(e.getKey())
                        .map(lot -> new com.agro.trace.packages.dto.PackedLotResponse(
                                lot.getLotId(),
                                lot.getStatus(),
                                lot.getQuantity(),
                                lot.getUnit(),
                                lot.getAssignedCenterId(),
                                lot.getCreatedAt(),
                                e.getValue().stream().map(this::toResponse).toList()))
                        .orElse(null))
                .filter(java.util.Objects::nonNull)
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
     * Tested packages waiting at a nodal centre for any supplier to collect.
     * The assigned-supplier field is a routing hint shown on the card, not a
     * lock: a demo with several supplier accounts must never dead-end
     * because the signed-in one is not the hinted one.
     */
    public PagedResponse<PackageResponse> getAvailableAtNodalCenter(Pageable pageable, String supplierUuid) {
        Page<com.agro.trace.packages.domain.Package> packages =
                packageRepository.findByStatusAndQuarantinedFalseAndRecalledFalseOrderByCreatedAtAsc(
                        LotStatus.AT_NODAL_CENTER, pageable);
        return PagedResponse.from(packages.map(this::toResponse));
    }

    // ── Destination + supplier assignment ─────────────────────

    private record DestInfo(String uuid, String name, String email, String city, double lat, double lng) {}

    private java.util.Optional<DestInfo> resolveDestination(String manufacturerUuid) {
        if (manufacturerUuid == null || manufacturerUuid.isBlank()) return java.util.Optional.empty();
        var user = userRepository.findByUuid(manufacturerUuid)
                .filter(u -> u.getUserType() == com.agro.trace.users.domain.UserType.MANUFACTURER_EMPLOYEE)
                .orElse(null);
        if (user == null) return java.util.Optional.empty();
        String city = user.getOrganizationId() != null
                ? organizationRepository.findById(user.getOrganizationId()).map(org -> org.getCity()).orElse(null)
                : null;
        var coords = nodalRoutingService.coordsForCity(city);
        if (coords.isEmpty()) return java.util.Optional.empty();
        String name = user.getName() != null ? user.getName() : user.getEmail();
        return java.util.Optional.of(new DestInfo(user.getUuid(), name, user.getEmail(), city, coords.get()[0], coords.get()[1]));
    }

    private double[] resolveDestinationCoords(String manufacturerUuid, String fallbackCity) {
        var resolved = resolveDestination(manufacturerUuid);
        if (resolved.isPresent()) return new double[]{resolved.get().lat(), resolved.get().lng()};
        return nodalRoutingService.coordsForCity(fallbackCity).orElse(null);
    }

    /** Every manufacturer plant a package can be headed to (unmapped ones are listed, not hidden). */
    public List<com.agro.trace.packages.dto.DestinationOptionResponse> destinations() {
        return listManufacturers().stream()
                .map(u -> resolveDestination(u.getUuid())
                        .map(d -> new com.agro.trace.packages.dto.DestinationOptionResponse(
                                d.uuid(), d.name(), d.email(), d.city(), null, null, null))
                        .orElseGet(() -> new com.agro.trace.packages.dto.DestinationOptionResponse(
                                u.getUuid(), u.getName() != null ? u.getName() : u.getEmail(), u.getEmail(),
                                null, null, "UNMAPPED",
                                "Plant location not mapped yet - set the organization city")))
                .sorted(java.util.Comparator.comparing(
                        (com.agro.trace.packages.dto.DestinationOptionResponse o) -> o.city() == null ? "" : o.city()))
                .toList();
    }

    /** Destination choices for one lot, with distance + planned mode from its centre. */
    public List<com.agro.trace.packages.dto.DestinationOptionResponse> destinationOptionsForLot(String lotId) {
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));
        var fromCenter = nearestAgentService.findById(lot.getAssignedCenterId());
        double fromLat = fromCenter != null ? fromCenter.getLatitude()
                : (lot.getOriginLatitude() != null ? lot.getOriginLatitude().doubleValue() : 0);
        double fromLng = fromCenter != null ? fromCenter.getLongitude()
                : (lot.getOriginLongitude() != null ? lot.getOriginLongitude().doubleValue() : 0);

        return listManufacturers().stream()
                .map(u -> {
                    var resolved = resolveDestination(u.getUuid());
                    if (resolved.isEmpty()) {
                        // Never hide a registered manufacturer: show it as
                        // unmapped so the missing plant city can be fixed.
                        String name = u.getName() != null ? u.getName() : u.getEmail();
                        return new com.agro.trace.packages.dto.DestinationOptionResponse(
                                u.getUuid(), name, u.getEmail(), null, null, "UNMAPPED",
                                "Plant location not mapped yet - set the organization city");
                    }
                    var d = resolved.get();
                    double km = com.agro.trace.routing.service.NearestAgentService.haversine(
                            fromLat, fromLng, d.lat(), d.lng());
                    var plan = fromCenter != null
                            ? nodalRoutingService.planRoute(fromCenter.getCenterId(), d.lat(), d.lng())
                            : null;
                    String mode = plan == null
                            ? (km <= com.agro.trace.routing.service.NodalRoutingService.DIRECT_MAX_KM ? "DIRECT" : "RELAY")
                            : (plan.direct() ? "DIRECT" : "RELAY");
                    String summary = plan != null
                            ? buildRouteSummary(fromCenter.getCenterId(), d.city(), plan)
                            : "To " + d.city() + " · " + Math.round(km) + " km";
                    return new com.agro.trace.packages.dto.DestinationOptionResponse(
                            d.uuid(), d.name(), d.email(), d.city(), Math.round(km * 10.0) / 10.0, mode, summary);
                })
                .sorted(java.util.Comparator.comparing(
                        (com.agro.trace.packages.dto.DestinationOptionResponse o) ->
                                o.distanceKm() == null ? Double.MAX_VALUE : o.distanceKm()))
                .toList();
    }

    /**
     * Redirect one sub-lot to a different plant while it is still at the
     * nodal centre (sub-lots of one lot may legitimately diverge).
     */
    @Transactional
    public PackageResponse setPackageDestination(String packageId, String manufacturerUuid, String actorUuid) {
        com.agro.trace.packages.domain.Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));
        if (pkg.getStatus() != LotStatus.AT_NODAL_CENTER) {
            throw new InvalidStateTransitionException(
                    "Destination can only be changed while the package is at a nodal centre (current: "
                            + pkg.getStatus() + ").");
        }
        DestInfo dest = resolveDestination(manufacturerUuid)
                .orElseThrow(() -> new BusinessException("DESTINATION_UNKNOWN",
                        "That manufacturer's plant location is not known. Pick a manufacturer with a recorded city.", 400));
        pkg.setDestinationManufacturerUuid(dest.uuid());
        pkg.setDestinationCity(dest.city());
        pkg.setAssignedSupplierUuid(assignLeastLoadedSupplier(pkg.getNodalCenterId()));
        pkg = packageRepository.save(pkg);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "PACKAGE", packageId,
                actorUuid, "NODAL_CENTER_AGENT",
                LotStatus.AT_NODAL_CENTER.name(), LotStatus.AT_NODAL_CENTER.name(),
                null, null, pkg.getQrId(),
                "{\"destinationManufacturerUuid\":\"" + dest.uuid() + "\",\"destinationCity\":\"" + dest.city() + "\"}",
                null
        );
        log.info("Package {} destination set to {} ({}) by {}", packageId, dest.city(), dest.uuid(), actorUuid);
        return toResponse(pkg);
    }

    /** Least-loaded supplier, preferring one whose territory is this centre. */
    private String assignLeastLoadedSupplier(String centerId) {
        var suppliers = userRepository.findByUserType(com.agro.trace.users.domain.UserType.SUPPLIER);
        if (suppliers.isEmpty()) return null;
        var territorial = centerId == null ? java.util.List.<com.agro.trace.users.domain.User>of()
                : suppliers.stream().filter(s -> centerId.equals(s.getBaseCenterId())).toList();
        var pool = territorial.isEmpty() ? suppliers : territorial;
        String best = null;
        long bestLoad = Long.MAX_VALUE;
        for (var s : pool) {
            long load = packageRepository.findByAssignedSupplierUuidAndStatus(s.getUuid(), LotStatus.AT_NODAL_CENTER).size()
                    + packageRepository.findByCurrentCustodianUuidAndStatus(s.getUuid(), LotStatus.AT_SUPPLIER).size();
            if (load < bestLoad) {
                bestLoad = load;
                best = s.getUuid();
            }
        }
        return best;
    }

    private String buildRouteSummary(String fromCenterId, String destCity,
                                     com.agro.trace.routing.service.NodalRoutingService.RoutePlan plan) {
        String city = destCity != null ? destCity : "manufacturer";
        long km = Math.round(plan.totalKm());
        if (plan.direct()) {
            if ("DIRECT_LONG_HAUL".equals(plan.method())) {
                return "Direct long-haul to " + city + " · " + km + " km (no relay centre in range)";
            }
            return "Direct to " + city + " · " + km + " km";
        }
        var from = nearestAgentService.findById(fromCenterId);
        StringBuilder sb = new StringBuilder();
        sb.append(from != null ? from.getCity() : fromCenterId);
        for (String viaId : plan.viaCentreIds()) {
            var via = nearestAgentService.findById(viaId);
            sb.append(" → ").append(via != null ? via.getCity() : viaId);
        }
        sb.append(" → ").append(city);
        sb.append(" · ").append(km).append(" km · ")
                .append(plan.viaCentreIds().size()).append(" relay hop")
                .append(plan.viaCentreIds().size() == 1 ? "" : "s");
        return sb.toString();
    }

    private PackageResponse toResponse(com.agro.trace.packages.domain.Package pkg) {
        String routeSummary = null;
        boolean directDelivery = false;
        if (pkg.getDestinationManufacturerUuid() != null && pkg.getNodalCenterId() != null) {
            double[] dest = resolveDestinationCoords(pkg.getDestinationManufacturerUuid(), pkg.getDestinationCity());
            if (dest != null) {
                var plan = nodalRoutingService.planRoute(pkg.getNodalCenterId(), dest[0], dest[1]);
                routeSummary = buildRouteSummary(pkg.getNodalCenterId(), pkg.getDestinationCity(), plan);
                directDelivery = plan.direct();
            } else if (pkg.getDestinationCity() != null) {
                routeSummary = "To " + pkg.getDestinationCity();
            }
        }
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
                pkg.getNodalCenterId(),
                pkg.getRelayDestinationId(),
                pkg.getTestingStatus(),
                pkg.isQuarantined(),
                pkg.isRecalled(),
                pkg.getNotes(),
                pkg.getCreatedAt(),
                pkg.getDestinationManufacturerUuid(),
                pkg.getDestinationCity(),
                pkg.getAssignedSupplierUuid(),
                routeSummary,
                directDelivery
        );
    }
}
