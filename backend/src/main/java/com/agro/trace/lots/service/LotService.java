package com.agro.trace.lots.service;

import com.agro.trace.blockchain.BlockchainAnchorService;
import com.agro.trace.common.domain.ActionType;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.dto.PagedResponse;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.common.exception.InvalidStateTransitionException;
import com.agro.trace.common.validation.LocationRequirement;
import com.agro.trace.lots.domain.Lot;
import com.agro.trace.lots.dto.LotCreateRequest;
import com.agro.trace.lots.dto.LotResponse;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.products.domain.Product;
import com.agro.trace.products.domain.ProductVariety;
import com.agro.trace.products.repository.ProductRepository;
import com.agro.trace.products.repository.ProductVarietyRepository;
import com.agro.trace.qr.service.QrService;
import com.agro.trace.traceability.service.TraceEventService;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class LotService {

    private final LotRepository lotRepository;
    private final ProductRepository productRepository;
    private final ProductVarietyRepository productVarietyRepository;
    private final UserRepository userRepository;
    private final QrService qrService;
    private final TraceEventService traceEventService;
    private final com.agro.trace.routing.service.NearestAgentService nearestAgentService;
    private final com.agro.trace.routing.service.MockRoutingService routingService;
    private final com.agro.trace.routing.service.NodalRoutingService nodalRoutingService;
    private final com.agro.trace.transfers.service.TransferOtpService transferOtpService;
    private final com.agro.trace.agents.service.AgentLoadService agentLoadService;
    private final com.agro.trace.organizations.repository.OrganizationRepository organizationRepository;
    private final BlockchainAnchorService blockchainAnchorService;

    private static final Set<LotStatus> DELETABLE_STATUSES = Set.of(LotStatus.CREATED);
    private static final Set<LotStatus> ACCEPTABLE_STATUSES = Set.of(LotStatus.CREATED);

    @Transactional
    public LotResponse createLot(LotCreateRequest request, String farmerUuid) {
        User farmer = userRepository.findByUuid(farmerUuid)
                .orElseThrow(() -> new EntityNotFoundException("Farmer", farmerUuid));

        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> new EntityNotFoundException("Product", String.valueOf(request.productId())));

        // A lot is a physical quantity; it cannot be registered without knowing where it is.
        LocationRequirement.require(request.latitude(), request.longitude(), "register a lot");

        // The variety must be an active variety of the selected crop.
        if (request.varietyId() != null) {
            ProductVariety variety = productVarietyRepository.findById(request.varietyId())
                    .orElseThrow(() -> new EntityNotFoundException("Variety", String.valueOf(request.varietyId())));
            if (!variety.isActive() || !product.getId().equals(variety.getProduct().getId())) {
                throw new BusinessException("VARIETY_MISMATCH",
                        "The selected variety does not belong to this crop.", 400);
            }
        }

        // Generate lot ID
        String lotId = "LOT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        Lot lot = new Lot();
        lot.setLotId(lotId);
        lot.setFarmerUuid(farmerUuid);
        lot.setProductId(request.productId());
        lot.setVarietyId(request.varietyId());
        lot.setQuantity(request.quantity());
        lot.setUnit(product.getDefaultUnit());
        lot.setStatus(LotStatus.CREATED);
        lot.setOriginLatitude(request.latitude());
        lot.setOriginLongitude(request.longitude());
        lot.setOriginAddress(request.originAddress());
        lot.setCurrentCustodianUuid(farmerUuid);
        lot.setCurrentCustodianRole("FARMER");
        lot.setEstimatedValue(request.estimatedValue());

        lot = lotRepository.save(lot);

        // Auto-assign via the nodal routing algorithm: nearest active centre
        // with capacity for this quantity (falling through to the next
        // nearest when full/closed), plus the least-loaded collecting agent.
        if (request.latitude() != null && request.longitude() != null) {
            Lot lotRef = lot;
            nodalRoutingService.assignLot(
                    request.latitude().doubleValue(), request.longitude().doubleValue(), lot.getQuantity())
                    .ifPresent(assignment -> {
                        lotRef.setAssignedCenterId(assignment.center().getCenterId());
                        lotRef.setAssignedAgentUuid(assignment.agentUuid());
                        log.info("Routing: lot {} -> centre {} ({:.1f}km), agent {}",
                                lotId, assignment.center().getCenterId(), assignment.distanceKm(), assignment.agentUuid());
                    });
        }


        // Generate QR for the lot
        String qrId = qrService.generateQr("LOT", lotId, "CREATED");
        // One scan: the collecting agent takes the lot from the farmer.
        qrService.renewStage(qrId, "CREATED", 1, "COLLECTING_AGENT", null);
        lot.setQrId(qrId);
        lot = lotRepository.save(lot);

        // Record trace event
        traceEventService.recordEvent(
                ActionType.LOT_CREATED,
                "LOT", lotId,
                farmerUuid, "FARMER",
                null, LotStatus.CREATED.name(),
                request.latitude(), request.longitude(),
                qrId, null
        );

        // Anchor the lot on-chain (Polygon Amoy). A chain problem never breaks
        // the farmer's flow — the event is queued for a later retry instead.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("lotId", lotId);
        anchorPayload.put("farmerUuid", farmerUuid);
        anchorPayload.put("productId", lot.getProductId());
        anchorPayload.put("quantity", lot.getQuantity());
        anchorPayload.put("unit", lot.getUnit());
        anchorPayload.put("qrId", qrId);
        anchorPayload.put("originAddress", lot.getOriginAddress());

        var anchorRef = blockchainAnchorService.anchorLotCreated(lotId, farmerUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            lot.setBlockchainRef(chainRef);
            lot = lotRepository.save(lot);
        }

        log.info("Lot created: {} by farmer {}", lotId, farmerUuid);
        return toResponse(lot);
    }

    @Transactional
    public LotResponse acceptLot(String lotId, String agentUuid, BigDecimal latitude, BigDecimal longitude,
                                 String qrId, String locationName) {
        LocationRequirement.require(latitude, longitude, "accept a lot");
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));

        if (!ACCEPTABLE_STATUSES.contains(lot.getStatus())) {
            throw new InvalidStateTransitionException("Lot cannot be accepted in current state: " + lot.getStatus());
        }

        // Vehicle capacity first: never consume the farmer's QR for a lot
        // that cannot physically join this load.
        agentLoadService.checkCapacityFor(agentUuid, lot);

        // The scanned QR must be this lot's current credential.
        String qrToConsume = qrId != null ? qrId : lot.getQrId();
        if (lot.getQrId() != null && !lot.getQrId().equals(qrToConsume)) {
            throw new BusinessException("QR_MISMATCH",
                    "This QR code does not belong to lot " + lotId + ".", 400);
        }
        qrService.consumeQr(qrToConsume, agentUuid, latitude, longitude, "COLLECTING_AGENT");

        lot.setStatus(LotStatus.ACCEPTED);
        lot.setAcceptedAt(Instant.now());
        lot.setAcceptedBy(agentUuid);
        lot.setCurrentCustodianUuid(agentUuid);
        lot.setCurrentCustodianRole("COLLECTING_AGENT");
        lot = lotRepository.save(lot);

        // The printed QR is permanent: only its stage and secret advance.
        // Next stage: one scan by the nodal centre.
        qrService.renewStage(qrToConsume, "ACCEPTED", 1, "NODAL_CENTER_AGENT", null);
        String newQrId = qrToConsume;

        // The lot joins the agent's current vehicle load (trip).
        agentLoadService.assignLotToTrip(agentUuid, lot);

        traceEventService.recordEvent(
                ActionType.LOT_ACCEPTED,
                "LOT", lotId,
                agentUuid, "COLLECTING_AGENT",
                LotStatus.CREATED.name(), LotStatus.ACCEPTED.name(),
                latitude, longitude,
                newQrId, null, locationName
        );

        // Anchor the custody handover on-chain.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("lotId", lotId);
        anchorPayload.put("fromCustodian", lot.getFarmerUuid());
        anchorPayload.put("toCustodian", agentUuid);
        anchorPayload.put("quantity", lot.getQuantity());
        anchorPayload.put("unit", lot.getUnit());
        anchorPayload.put("qrId", newQrId);

        var anchorRef = blockchainAnchorService.anchorCustodyTransfer(
                "LOT", lotId, agentUuid, lot.getFarmerUuid(), agentUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            lot.setBlockchainRef(chainRef);
            lot = lotRepository.save(lot);
        }

        log.info("Lot accepted: {} by agent {}", lotId, agentUuid);
        return toResponse(lot);
    }

    @Transactional
    public void deleteLot(String lotId, String farmerUuid) {
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));

        if (!lot.getFarmerUuid().equals(farmerUuid)) {
            throw new BusinessException("FORBIDDEN_ACCESS", "You can only delete your own lots", 403);
        }

        if (!DELETABLE_STATUSES.contains(lot.getStatus())) {
            throw new InvalidStateTransitionException("Cannot delete lot in status: " + lot.getStatus());
        }

        lot.setActive(false);
        lotRepository.save(lot);

        traceEventService.recordEvent(
                ActionType.LOT_DELETED, "LOT", lotId,
                farmerUuid, "FARMER",
                lot.getStatus().name(), "DELETED",
                null, null, null, null
        );

        log.info("Lot deleted: {} by farmer {}", lotId, farmerUuid);
    }

    public LotResponse getLot(String lotId) {
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));
        return toResponse(lot);
    }

    public PagedResponse<LotResponse> getFarmerLots(String farmerUuid, Pageable pageable) {
        Page<Lot> lots = lotRepository.findByFarmerUuidOrderByCreatedAtDesc(farmerUuid, pageable);
        return PagedResponse.from(lots.map(this::toResponse));
    }

    public PagedResponse<LotResponse> getAgentLots(String agentUuid, Pageable pageable) {
        Page<Lot> lots = lotRepository.findByCurrentCustodianUuidOrderByCreatedAtDesc(agentUuid, pageable);
        return PagedResponse.from(lots.map(this::toResponse));
    }

    /**
     * Lots visible on a collecting agent's desk: open lots awaiting pickup
     * plus the lots that agent already holds.
     */
    public PagedResponse<LotResponse> getCollectionDesk(String agentUuid, Pageable pageable) {
        Page<Lot> lots = lotRepository.findCollectionDeskLots(agentUuid, LotStatus.CREATED, pageable);
        return PagedResponse.from(lots.map(this::toResponse));
    }

    public List<LotResponse> getLotsByStatus(LotStatus status) {
        return lotRepository.findByStatus(status).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public LotResponse receiveAtNodal(String lotId, String nodalUuid, String qrId,
                                      BigDecimal latitude, BigDecimal longitude, String locationName) {
        LocationRequirement.require(latitude, longitude, "receive a lot at the nodal centre");
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));

        if (lot.getStatus() != LotStatus.ACCEPTED) {
            throw new InvalidStateTransitionException(
                    "Lot cannot be received at a nodal centre in current state: " + lot.getStatus());
        }

        // Carrier OTP gate: one unified load OTP verified by this nodal
        // centre covers every lot in the agent's load. Legacy lots without
        // a trip fall back to the per-lot transfer OTP.
        if (lot.getTripId() != null) {
            agentLoadService.requireTripVerified(lot.getTripId(), nodalUuid);
        } else {
            transferOtpService.requireVerifiedOtp(nodalUuid, lotId);
        }

        String qrToConsume = qrId != null ? qrId : lot.getQrId();
        if (lot.getQrId() != null && !lot.getQrId().equals(qrToConsume)) {
            throw new BusinessException("QR_MISMATCH",
                    "This QR code does not belong to lot " + lotId + ".", 400);
        }
        qrService.consumeQr(qrToConsume, nodalUuid, latitude, longitude, "NODAL_CENTER_AGENT");

        String previousCustodian = lot.getCurrentCustodianUuid();
        lot.setStatus(LotStatus.AT_NODAL_CENTER);
        lot.setCurrentCustodianUuid(nodalUuid);
        lot.setCurrentCustodianRole("NODAL_CENTER_AGENT");

        // The lot itself has no more scans: its packages take over.
        qrService.renewStage(qrToConsume, "AT_NODAL_CENTER", 0, null, null);
        String newQrId = qrToConsume;
        lot = lotRepository.save(lot);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED,
                "LOT", lotId,
                nodalUuid, "NODAL_CENTER_AGENT",
                LotStatus.ACCEPTED.name(), LotStatus.AT_NODAL_CENTER.name(),
                latitude, longitude,
                newQrId, "{\"fromCustodian\":\"" + previousCustodian + "\"}", locationName
        );

        // Close the load when its last lot has been handed over.
        agentLoadService.onLotDelivered(lot);

        log.info("Lot {} received at nodal centre {} by {}", lotId, lot.getAssignedCenterId(), nodalUuid);
        return toResponse(lot);
    }

    /**
     * The collecting agent declines a lot at pickup. The rejection is
     * stamped (who, when, where, why) and lands in the rejected section
     * of that agent's load report at the nodal centre.
     */
    @Transactional
    public LotResponse rejectLot(String lotId, String agentUuid, String reason,
                                 BigDecimal latitude, BigDecimal longitude, String locationName) {
        LocationRequirement.require(latitude, longitude, "reject a lot");
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));

        if (lot.getStatus() != LotStatus.CREATED) {
            throw new InvalidStateTransitionException(
                    "Only an uncollected lot can be rejected (current: " + lot.getStatus() + ").");
        }
        // The collection desk is a shared pool: the agent at the farm decides.

        String cleanReason = reason == null ? "" : reason.replace("\\", "").replace("\"", "").trim();
        lot.setStatus(LotStatus.REJECTED);
        lot.setRejectedBy(agentUuid);
        lot.setRejectedAt(Instant.now());
        lot.setRejectedReason(cleanReason.isEmpty() ? null : cleanReason);
        lot.setCurrentCustodianUuid(agentUuid);
        lot.setCurrentCustodianRole("COLLECTING_AGENT");
        lot = lotRepository.save(lot);

        traceEventService.recordEvent(
                ActionType.LOT_REJECTED,
                "LOT", lotId,
                agentUuid, "COLLECTING_AGENT",
                LotStatus.CREATED.name(), LotStatus.REJECTED.name(),
                latitude, longitude,
                null, "{\"reason\":\"" + cleanReason + "\"}", locationName
        );

        log.info("Lot {} rejected by agent {}: {}", lotId, agentUuid, cleanReason);
        return toResponse(lot);
    }

    /**
     * The nodal centre sets where this lot is headed: a manufacturer plant.
     * Done once at first receipt (before packages are generated); every
     * sub-lot inherits it, and the routing layer decides direct (≤200 km)
     * vs relayed delivery from there.
     */
    @Transactional
    public LotResponse setDestination(String lotId, String manufacturerUuid, String actorUuid) {
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));

        if (lot.getStatus() != LotStatus.AT_NODAL_CENTER && lot.getStatus() != LotStatus.PACKAGED) {
            throw new InvalidStateTransitionException(
                    "Destination can only be set after the lot is received at a nodal centre (current: "
                            + lot.getStatus() + ").");
        }

        User manufacturer = userRepository.findByUuid(manufacturerUuid)
                .orElseThrow(() -> new EntityNotFoundException("Manufacturer", manufacturerUuid));
        if (manufacturer.getUserType() != com.agro.trace.users.domain.UserType.MANUFACTURER_EMPLOYEE) {
            throw new BusinessException("INVALID_MANUFACTURER",
                    "Selected user is not a manufacturer employee.", 400);
        }
        String city = manufacturer.getOrganizationId() != null
                ? organizationRepository.findById(manufacturer.getOrganizationId())
                        .map(org -> org.getCity()).orElse(null)
                : null;
        if (city == null || city.isBlank()
                || nodalRoutingService.coordsForCity(city).isEmpty()) {
            throw new BusinessException("DESTINATION_UNKNOWN",
                    "That manufacturer's plant location is not known. Pick a manufacturer with a recorded city.", 400);
        }

        lot.setDestinationManufacturerUuid(manufacturerUuid);
        lot.setDestinationCity(city);
        lot = lotRepository.save(lot);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED,
                "LOT", lotId,
                actorUuid, "NODAL_CENTER_AGENT",
                lot.getStatus().name(), lot.getStatus().name(),
                lot.getOriginLatitude(), lot.getOriginLongitude(),
                lot.getQrId(),
                "{\"destinationManufacturerUuid\":\"" + manufacturerUuid + "\",\"destinationCity\":\"" + city + "\"}",
                null
        );

        log.info("Lot {} destination set to {} ({}) by {}", lotId, city, manufacturerUuid, actorUuid);
        return toResponse(lot);
    }

    /** Lots waiting at nodal centres: accepted by agents + already here. */
    public List<LotResponse> getNodalIncoming(String nodalUuid) {
        var incoming = lotRepository.findByStatus(LotStatus.ACCEPTED);
        var mine = lotRepository.findByCurrentCustodianUuidOrderByCreatedAtDesc(
                nodalUuid, org.springframework.data.domain.Pageable.unpaged()).stream()
                .filter(l -> l.getStatus() == LotStatus.AT_NODAL_CENTER || l.getStatus() == LotStatus.PACKAGED)
                .toList();
        var combined = new java.util.ArrayList<Lot>();
        combined.addAll(incoming);
        combined.addAll(mine);
        combined.sort(java.util.Comparator.comparing(Lot::getCreatedAt, java.util.Comparator.nullsLast(java.time.Instant::compareTo)));
        return combined.stream().map(this::toResponse).toList();
    }

    private LotResponse toResponse(Lot lot) {
        return new LotResponse(
                lot.getLotId(),
                lot.getFarmerUuid(),
                lot.getProductId(),
                lot.getVarietyId(),
                lot.getQuantity(),
                lot.getUnit(),
                lot.getStatus(),
                lot.getOriginLatitude(),
                lot.getOriginLongitude(),
                lot.getOriginAddress(),
                lot.getEstimatedValue(),
                lot.getCurrentCustodianUuid(),
                lot.getCurrentCustodianRole(),
                lot.getQrId(),
                qrService.getOriginQrId("LOT", lot.getLotId(), "CREATED"),
                lot.getAssignedCenterId(),
                lot.getAssignedAgentUuid(),
                lot.getAcceptedAt(),
                lot.getCreatedAt(),
                lot.getUpdatedAt(),
                lot.isRecalled(),
                lot.getNotes(),
                lot.getTripId(),
                agentLoadService.isTripVerified(lot.getTripId()),
                lot.getDestinationManufacturerUuid(),
                lot.getDestinationCity()
        );
    }
}