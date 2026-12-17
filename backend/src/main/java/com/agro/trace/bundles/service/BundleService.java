package com.agro.trace.bundles.service;

import com.agro.trace.blockchain.BlockchainAnchorService;
import com.agro.trace.bundles.domain.Bundle;
import com.agro.trace.bundles.dto.BundleResponse;
import com.agro.trace.bundles.repository.BundleRepository;
import com.agro.trace.common.domain.ActionType;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.common.exception.InvalidStateTransitionException;
import com.agro.trace.common.validation.LocationRequirement;
import com.agro.trace.qr.service.QrService;
import com.agro.trace.traceability.service.TraceEventService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class BundleService {

    private final BundleRepository bundleRepository;
    private final QrService qrService;
    private final TraceEventService traceEventService;
    private final BlockchainAnchorService blockchainAnchorService;
    private final com.agro.trace.users.repository.UserRepository userRepository;
    private final com.agro.trace.transfers.service.TransferOtpService transferOtpService;
    private final BundleLoadService bundleLoadService;

    /** Statuses that mean a supplier is currently responsible for a bundle. */
    private static final List<LotStatus> CARRIER_STATUSES =
            List.of(LotStatus.IN_TRANSIT, LotStatus.AT_SUPPLIER);

    @Transactional
    public BundleResponse receiveBundle(String bundleId, String distributorUuid, BigDecimal latitude, BigDecimal longitude,
                                        String qrId, String locationName) {
        LocationRequirement.require(latitude, longitude, "receive a bundle");

        Bundle bundle = getBundleEntity(bundleId);

        if (bundleLoadService.isInActiveLoad(bundleId)) {
            throw new InvalidStateTransitionException(
                    "Bundle " + bundleId + " is moving as part of a load. Receive the load instead.");
        }

        // Two legitimate arrivals: straight from the manufacturer (legacy
        // direct leg) or from the supplier carrier. Anything else is a
        // bundle that is not waiting for this distributor.
        if (bundle.getStatus() != LotStatus.BUNDLED && bundle.getStatus() != LotStatus.IN_TRANSIT) {
            throw new InvalidStateTransitionException("Bundle must be BUNDLED or IN_TRANSIT to receive");
        }
        if (bundle.getStatus() == LotStatus.IN_TRANSIT
                && !distributorUuid.equals(bundle.getCurrentCustodianUuid())) {
            throw new InvalidStateTransitionException("This bundle is not assigned to you.");
        }
        if (bundle.isQuarantined() || bundle.isRecalled()) {
            throw new InvalidStateTransitionException("Bundle " + bundleId + " cannot be received.");
        }

        // Carrier OTP gate: manufacturer-issued OTP verified by distributor.
        transferOtpService.requireVerifiedOtp(distributorUuid, bundleId);

        // The scanned QR must be this bundle's current credential (an item
        // inside the bundle carries a copy of the same QR, so it matches too).
        String qrToConsume = qrId != null ? qrId : bundle.getQrId();
        if (bundle.getQrId() != null && !bundle.getQrId().equals(qrToConsume)) {
            throw new BusinessException("QR_MISMATCH",
                    "This QR code does not belong to bundle " + bundleId + ".", 400);
        }
        if (qrToConsume == null) {
            throw new BusinessException("QR_MISSING",
                    "This bundle has no active QR credential to scan.", 400);
        }

        String fromCustodian = bundle.getCurrentCustodianUuid();
        LotStatus previousStatus = bundle.getStatus();

        qrService.consumeQr(qrToConsume, distributorUuid, latitude, longitude, "DISTRIBUTOR_EMPLOYEE");

        bundle.setStatus(LotStatus.AT_DISTRIBUTOR);
        bundle.setCurrentCustodianUuid(distributorUuid);
        bundle.setCurrentCustodianRole("DISTRIBUTOR_EMPLOYEE");

        qrService.advanceStage(qrToConsume, "AT_DISTRIBUTOR");
        String newQrId = qrToConsume;
        bundle = bundleRepository.save(bundle);

        traceEventService.recordEvent(
                ActionType.DISTRIBUTOR_RECEIVED, "BUNDLE", bundleId,
                distributorUuid, "DISTRIBUTOR_EMPLOYEE",
                previousStatus.name(), LotStatus.AT_DISTRIBUTOR.name(),
                latitude, longitude, newQrId, null, locationName
        );

        // Anchor the handover to the distributor on-chain.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("bundleId", bundleId);
        anchorPayload.put("manufacturerLotId", bundle.getManufacturerLotId());
        anchorPayload.put("fromCustodian", fromCustodian);
        anchorPayload.put("toCustodian", distributorUuid);
        anchorPayload.put("quantity", bundle.getQuantity());
        anchorPayload.put("qrId", newQrId);

        var anchorRef = blockchainAnchorService.anchorCustodyTransfer(
                "BUNDLE", bundleId, distributorUuid,
                fromCustodian, distributorUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            bundle.setBlockchainRef(chainRef);
            bundle = bundleRepository.save(bundle);
        }

        return toResponse(bundle);
    }

    // ── Manufacturer → distributor ─────────────────────────────────────

    /**
     * Manufacturer dispatches a finished bundle straight to a distribution
     * centre. The distributor sees it in transit on their desk, verifies the
     * OTP and scans the bundle QR to take custody.
     */
    @Transactional
    public BundleResponse dispatchToDistributor(String bundleId, String manufacturerUuid,
                                                String distributorUuid,
                                                BigDecimal latitude, BigDecimal longitude,
                                                String locationName) {
        LocationRequirement.require(latitude, longitude, "dispatch a bundle to a distributor");

        Bundle bundle = getBundleEntity(bundleId);
        if (bundle.isQuarantined() || bundle.isRecalled()) {
            throw new InvalidStateTransitionException("Bundle " + bundleId + " cannot be dispatched.");
        }
        if (bundle.getStatus() != LotStatus.BUNDLED) {
            throw new InvalidStateTransitionException(
                    "Bundle must be BUNDLED at the manufacturer to dispatch (current: " + bundle.getStatus() + ").");
        }
        if (bundle.getCurrentCustodianUuid() != null
                && !bundle.getCurrentCustodianUuid().equals(manufacturerUuid)) {
            throw new InvalidStateTransitionException("This bundle is not in your custody.");
        }

        String targetDistributor = distributorUuid;
        if (targetDistributor == null || targetDistributor.isBlank()) {
            targetDistributor = userRepository.findByUserType(com.agro.trace.users.domain.UserType.DISTRIBUTOR_EMPLOYEE)
                    .stream()
                    .findFirst()
                    .map(u -> u.getUuid())
                    .orElse(null);
        }
        if (targetDistributor == null) {
            throw new BusinessException("NO_DISTRIBUTOR",
                    "No distribution centre is registered to receive this bundle.", 400);
        }

        String fromCustodian = bundle.getCurrentCustodianUuid();
        String stickerQrId = bundle.getQrId();
        bundle.setStatus(LotStatus.IN_TRANSIT);
        bundle.setCurrentCustodianUuid(targetDistributor);
        bundle.setCurrentCustodianRole("DISTRIBUTOR_EMPLOYEE");
        bundle.setNextDestinationUuid(null);
        bundle.setNextDestinationRole(null);
        bundle = bundleRepository.save(bundle);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "BUNDLE", bundleId,
                manufacturerUuid, "MANUFACTURER_EMPLOYEE",
                LotStatus.BUNDLED.name(), LotStatus.IN_TRANSIT.name(),
                latitude, longitude, stickerQrId,
                "{\"leg\":\"MANUFACTURER_TO_DISTRIBUTOR\",\"distributorUuid\":\"" + targetDistributor + "\"}",
                locationName
        );

        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("bundleId", bundleId);
        anchorPayload.put("manufacturerLotId", bundle.getManufacturerLotId());
        anchorPayload.put("fromCustodian", fromCustodian);
        anchorPayload.put("toCustodian", targetDistributor);
        anchorPayload.put("leg", "MANUFACTURER_TO_DISTRIBUTOR");
        anchorPayload.put("qrId", stickerQrId);
        var anchorRef = blockchainAnchorService.anchorCustodyTransfer(
                "BUNDLE", bundleId, manufacturerUuid, fromCustodian, targetDistributor, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            bundle.setBlockchainRef(chainRef);
            bundle = bundleRepository.save(bundle);
        }

        log.info("Bundle {} dispatched by manufacturer {} to distributor {}",
                bundleId, manufacturerUuid, targetDistributor);
        return toResponse(bundle);
    }

    /** Bundles currently assigned to / held by this supplier carrier. */
    public List<BundleResponse> getSupplierDesk(String supplierUuid) {
        return bundleRepository
                .findByCurrentCustodianUuidAndStatusInOrderByCreatedAtDesc(supplierUuid, CARRIER_STATUSES)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Carrier scans the bundle QR and takes custody. The OTP issued by the
     * previous holder must already be verified by this supplier.
     */
    @Transactional
    public BundleResponse supplierReceive(String bundleId, String supplierUuid,
                                          BigDecimal latitude, BigDecimal longitude,
                                          String qrId, String locationName) {
        LocationRequirement.require(latitude, longitude, "receive a bundle as carrier");

        Bundle bundle = getBundleEntity(bundleId);
        if (bundleLoadService.isInActiveLoad(bundleId)) {
            throw new InvalidStateTransitionException(
                    "Bundle " + bundleId + " is moving as part of a load. Receive the load instead.");
        }
        if (bundle.isQuarantined() || bundle.isRecalled()) {
            throw new InvalidStateTransitionException("Bundle " + bundleId + " cannot be received.");
        }
        if (bundle.getStatus() != LotStatus.IN_TRANSIT) {
            throw new InvalidStateTransitionException(
                    "Bundle is not awaiting carrier receipt (current: " + bundle.getStatus() + ").");
        }
        if (!supplierUuid.equals(bundle.getCurrentCustodianUuid())) {
            throw new InvalidStateTransitionException("This bundle is not assigned to you.");
        }

        // Carrier OTP gate: the previous holder's OTP must be verified first.
        transferOtpService.requireVerifiedOtp(supplierUuid, bundleId);

        String qrToConsume = qrId != null ? qrId : bundle.getQrId();
        if (bundle.getQrId() != null && !bundle.getQrId().equals(qrToConsume)) {
            throw new BusinessException("QR_MISMATCH",
                    "This QR code does not belong to bundle " + bundleId + ".", 400);
        }
        if (qrToConsume == null) {
            throw new BusinessException("QR_MISSING",
                    "This bundle has no active QR credential to scan.", 400);
        }

        LotStatus previousStatus = bundle.getStatus();
        String nextDestination = bundle.getNextDestinationUuid();

        qrService.consumeQr(qrToConsume, supplierUuid, latitude, longitude, "SUPPLIER");

        qrService.advanceStage(qrToConsume, "AT_SUPPLIER");
        String newQrId = qrToConsume;
        bundle.setStatus(LotStatus.AT_SUPPLIER);
        bundle.setCurrentCustodianUuid(supplierUuid);
        bundle.setCurrentCustodianRole("SUPPLIER");
        bundle = bundleRepository.save(bundle);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "BUNDLE", bundleId,
                supplierUuid, "SUPPLIER",
                previousStatus.name(), LotStatus.AT_SUPPLIER.name(),
                latitude, longitude, newQrId,
                "{\"leg\":\"CARRIER_RECEIVED\",\"nextDestinationUuid\":\""
                        + (nextDestination != null ? nextDestination : "") + "\"}", locationName
        );

        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("bundleId", bundleId);
        anchorPayload.put("manufacturerLotId", bundle.getManufacturerLotId());
        anchorPayload.put("carrierUuid", supplierUuid);
        anchorPayload.put("leg", "CARRIER_RECEIVED");
        anchorPayload.put("qrId", newQrId);
        var anchorRef = blockchainAnchorService.anchorCustodyTransfer(
                "BUNDLE", bundleId, supplierUuid, supplierUuid, supplierUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            bundle.setBlockchainRef(chainRef);
            bundle = bundleRepository.save(bundle);
        }

        log.info("Bundle {} received by carrier {} (next destination {})",
                bundleId, supplierUuid, nextDestination);
        return toResponse(bundle);
    }

    /**
     * Carrier hands the bundle to the next custodian: a distribution centre
     * (first junction) or the retailer recorded on the bundle (second
     * junction). The QR stays on the bundle for the receiver to scan.
     */
    @Transactional
    public BundleResponse supplierDispatch(String bundleId, String supplierUuid, String receiverUuid,
                                           BigDecimal latitude, BigDecimal longitude, String locationName) {
        LocationRequirement.require(latitude, longitude, "dispatch a bundle");

        Bundle bundle = getBundleEntity(bundleId);
        if (bundleLoadService.isInActiveLoad(bundleId)) {
            throw new InvalidStateTransitionException(
                    "Bundle " + bundleId + " is moving as part of a load. Dispatch the load instead.");
        }
        if (bundle.isQuarantined() || bundle.isRecalled()) {
            throw new InvalidStateTransitionException("Bundle " + bundleId + " cannot be dispatched.");
        }
        if (bundle.getStatus() != LotStatus.AT_SUPPLIER) {
            throw new InvalidStateTransitionException(
                    "Bundle must be with the carrier to dispatch (current: " + bundle.getStatus() + ").");
        }
        if (!supplierUuid.equals(bundle.getCurrentCustodianUuid())) {
            throw new InvalidStateTransitionException("This bundle is not in your custody.");
        }

        var receiver = userRepository.findByUuid(receiverUuid)
                .orElseThrow(() -> new EntityNotFoundException("Receiver", receiverUuid));
        String receiverRole;
        if (receiver.getUserType() == com.agro.trace.users.domain.UserType.RETAILER) {
            receiverRole = "RETAILER";
            if (bundle.getNextDestinationUuid() != null
                    && !bundle.getNextDestinationUuid().equals(receiverUuid)) {
                throw new BusinessException("DESTINATION_MISMATCH",
                        "This bundle is routed to a different retailer.", 400);
            }
        } else if (receiver.getUserType() == com.agro.trace.users.domain.UserType.DISTRIBUTOR_EMPLOYEE) {
            receiverRole = "DISTRIBUTOR_EMPLOYEE";
        } else {
            throw new BusinessException("INVALID_RECEIVER",
                    "A bundle can only be handed to a distributor or a retailer.", 400);
        }

        String stickerQrId = bundle.getQrId();
        bundle.setStatus(LotStatus.IN_TRANSIT);
        bundle.setCurrentCustodianUuid(receiverUuid);
        bundle.setCurrentCustodianRole(receiverRole);
        bundle.setNextDestinationUuid(null);
        bundle.setNextDestinationRole(null);
        bundle = bundleRepository.save(bundle);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "BUNDLE", bundleId,
                supplierUuid, "SUPPLIER",
                LotStatus.AT_SUPPLIER.name(), LotStatus.IN_TRANSIT.name(),
                latitude, longitude, stickerQrId,
                "{\"leg\":\"FROM_CARRIER\",\"toReceiverUuid\":\"" + receiverUuid
                        + "\",\"receiverRole\":\"" + receiverRole + "\"}", locationName
        );

        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("bundleId", bundleId);
        anchorPayload.put("manufacturerLotId", bundle.getManufacturerLotId());
        anchorPayload.put("fromCustodian", supplierUuid);
        anchorPayload.put("toCustodian", receiverUuid);
        anchorPayload.put("leg", "CARRIER_TO_RECEIVER");
        anchorPayload.put("qrId", stickerQrId);
        var anchorRef = blockchainAnchorService.anchorCustodyTransfer(
                "BUNDLE", bundleId, supplierUuid, supplierUuid, receiverUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            bundle.setBlockchainRef(chainRef);
            bundle = bundleRepository.save(bundle);
        }

        log.info("Bundle {} dispatched by carrier {} to {} ({})",
                bundleId, supplierUuid, receiverUuid, receiverRole);
        return toResponse(bundle);
    }

    @Transactional
    public BundleResponse verifyDistributor(String bundleId, String distributorUuid) {
        Bundle bundle = getBundleEntity(bundleId);

        if (bundle.getStatus() != LotStatus.AT_DISTRIBUTOR) {
            throw new InvalidStateTransitionException("Bundle must be at distributor to verify");
        }

        bundle.setDistributorVerified(true);
        bundle = bundleRepository.save(bundle);

        log.info("Bundle {} verified by distributor {}", bundleId, distributorUuid);
        return toResponse(bundle);
    }

    @Transactional
    public BundleResponse dispatchToRetailer(String bundleId, String retailerUuid, String distributorUuid,
                                             BigDecimal latitude, BigDecimal longitude, String locationName) {
        Bundle bundle = getBundleEntity(bundleId);
        if (bundleLoadService.isInActiveLoad(bundleId)) {
            throw new InvalidStateTransitionException(
                    "Bundle " + bundleId + " is moving as part of a load. Dispatch the load instead.");
        }

        if (!bundle.isDistributorVerified()) {
            throw new InvalidStateTransitionException("Bundle must be distributor-verified before dispatch");
        }

        var retailer = userRepository.findByUuid(retailerUuid)
                .orElseThrow(() -> new EntityNotFoundException("Retailer", retailerUuid));
        if (retailer.getUserType() != com.agro.trace.users.domain.UserType.RETAILER) {
            throw new BusinessException("INVALID_RETAILER",
                    "Selected user is not a retailer.", 400);
        }

        // Direct handover to the retailer: the printed bundle QR stays the
        // same, the retailer verifies the distributor's OTP and scans it.
        String stickerQrId = bundle.getQrId();

        bundle.setStatus(LotStatus.IN_TRANSIT);
        bundle.setCurrentCustodianUuid(retailerUuid);
        bundle.setCurrentCustodianRole("RETAILER");
        bundle.setNextDestinationUuid(null);
        bundle.setNextDestinationRole(null);
        bundle = bundleRepository.save(bundle);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "BUNDLE", bundleId,
                distributorUuid, "DISTRIBUTOR_EMPLOYEE",
                LotStatus.AT_DISTRIBUTOR.name(), LotStatus.IN_TRANSIT.name(),
                latitude, longitude, stickerQrId,
                "{\"toRetailerUuid\":\"" + retailerUuid + "\"}", locationName
        );

        log.info("Bundle {} dispatched directly to retailer {} by {} (sticker qr {})",
                bundleId, retailerUuid, distributorUuid, stickerQrId);
        return toResponse(bundle);
    }

    /** Retailers a distributor can release bundles to. */
    public List<com.agro.trace.users.domain.User> listRetailers() {
        return userRepository.findByUserType(com.agro.trace.users.domain.UserType.RETAILER);
    }

    /** Distribution centres a supplier carrier can deliver a bundle to. */
    public List<com.agro.trace.users.domain.User> listDistributors() {
        return userRepository.findByUserType(com.agro.trace.users.domain.UserType.DISTRIBUTOR_EMPLOYEE);
    }

    @Transactional
    public BundleResponse retailerReceive(String bundleId, String retailerUuid, BigDecimal latitude, BigDecimal longitude,
                                          String qrId, String locationName) {
        LocationRequirement.require(latitude, longitude, "receive a bundle");

        Bundle bundle=getBundleEntity(bundleId);
        // BLOCK if bundle is quarantined or recalled
        if (bundle.isQuarantined()) {
            throw new com.agro.trace.common.exception.InvalidStateTransitionException(
                    "Bundle " + bundleId + " is QUARANTINED. Cannot proceed.");
        }
        if (bundle.isRecalled()) {
            throw new com.agro.trace.common.exception.InvalidStateTransitionException(
                    "Bundle " + bundleId + " is RECALLED. Cannot proceed.");
        }

        // BLOCK if bundle is quarantined or recalled
        if (bundle.isQuarantined()) {
            throw new com.agro.trace.common.exception.InvalidStateTransitionException(
                    "Bundle " + bundleId + " is QUARANTINED. Cannot proceed.");
        }
        if (bundle.isRecalled()) {
            throw new com.agro.trace.common.exception.InvalidStateTransitionException(
                    "Bundle " + bundleId + " is RECALLED. Cannot proceed.");
        }

        if (bundle.getStatus() != LotStatus.IN_TRANSIT && bundle.getStatus() != LotStatus.AT_DISTRIBUTOR) {
            throw new InvalidStateTransitionException("Bundle is not available for retailer receipt");
        }

        if (bundle.isRetailerReceived()) {
            throw new BusinessException("RETAILER_RECEIPT_INVALID", "Bundle already received by retailer");
        }

        if (bundleLoadService.isInActiveLoad(bundleId)) {
            throw new InvalidStateTransitionException(
                    "Bundle " + bundleId + " is still moving in a load. Accept the load first.");
        }
        // Carrier OTP gate: the load OTP covers every bundle once the retailer
        // accepted the load; otherwise the per-bundle OTP is required.
        if (!bundleLoadService.hasReceivedLoadCovering(bundleId, retailerUuid)) {
            transferOtpService.requireVerifiedOtp(retailerUuid, bundleId);
        }

        qrService.consumeQr(qrId != null ? qrId : bundle.getQrId(), retailerUuid, latitude, longitude,
                "RETAILER");

        bundle.setStatus(LotStatus.AT_RETAILER);
        bundle.setCurrentCustodianUuid(retailerUuid);
        bundle.setCurrentCustodianRole("RETAILER");
        bundle.setRetailerReceived(true);
        bundle.setRetailerReceivedAt(Instant.now());
        bundle.setRetailerUuid(retailerUuid);
        bundle = bundleRepository.save(bundle);

        traceEventService.recordEvent(
                ActionType.RETAILER_RECEIVED, "BUNDLE", bundleId,
                retailerUuid, "RETAILER",
                LotStatus.IN_TRANSIT.name(), LotStatus.AT_RETAILER.name(),
                latitude, longitude, bundle.getQrId(), null, locationName
        );

        // Anchor the retail receipt on-chain.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("bundleId", bundleId);
        anchorPayload.put("manufacturerLotId", bundle.getManufacturerLotId());
        anchorPayload.put("retailerUuid", retailerUuid);
        anchorPayload.put("quantity", bundle.getQuantity());
        anchorPayload.put("qrId", bundle.getQrId());

        var anchorRef = blockchainAnchorService.anchorRetailerReceipt(
                bundleId, retailerUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            bundle.setBlockchainRef(chainRef);
            bundle = bundleRepository.save(bundle);
        }

        log.info("Bundle {} received by retailer {}", bundleId, retailerUuid);
        return toResponse(bundle);
    }

    public BundleResponse getBundle(String bundleId) {
        return toResponse(getBundleEntity(bundleId));
    }

    public List<BundleResponse> getAvailableBundles(String custodianUuid) {
        return bundleRepository.findByCurrentCustodianUuid(custodianUuid).stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Bundles waiting for this distributor to take custody, plus the ones they
     * already hold.
     */
    public List<BundleResponse> getDistributorDesk(String distributorUuid) {
        return bundleRepository.findDistributorDesk(distributorUuid, LotStatus.BUNDLED).stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Bundles released for retail (verified by a distributor and not yet
     * received), plus the ones this retailer already holds.
     */
    public List<BundleResponse> getRetailerDesk(String retailerUuid) {
        return bundleRepository.findRetailerDesk(retailerUuid, LotStatus.AT_DISTRIBUTOR).stream()
                .map(this::toResponse)
                .toList();
    }

    private Bundle getBundleEntity(String bundleId) {
        return bundleRepository.findByBundleId(bundleId)
                .orElseThrow(() -> new EntityNotFoundException("Bundle", bundleId));
    }

    private BundleResponse toResponse(Bundle bundle) {
        return new BundleResponse(
                bundle.getBundleId(), bundle.getManufacturerLotId(), bundle.getBundleType(),
                bundle.getQuantity(), bundle.getUnit(), bundle.getStatus(),
                bundle.getCurrentCustodianUuid(), bundle.getCurrentCustodianRole(),
                bundle.getQrId(),
                // Distinct child QR shared by every numbered item in the bundle.
                bundle.getItemQrId(),
                bundle.isRecalled(), bundle.isQuarantined(),
                bundle.isRetailerReceived(), bundle.isDistributorVerified(),
                bundle.getNextDestinationUuid(), bundle.getNextDestinationRole(),
                bundle.getNotes(), bundle.getCreatedAt()
        );
    }
}