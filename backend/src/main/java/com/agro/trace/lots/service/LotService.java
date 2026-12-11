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

        // Auto-assign nearest nodal center if GPS provided
        if (request.latitude() != null && request.longitude() != null) {
            var nearest = nearestAgentService.findNearest(request.latitude().doubleValue(), request.longitude().doubleValue());
            if (nearest != null) {
                lot.setNodalCenterId(Long.valueOf(nearest.getCenterId().hashCode()));
                log.info("Assigned nearest center: {} ({}) to lot {}", nearest.getName(), nearest.getCity(), lotId);
                lot.setOriginAddress(nearest.getCity() + ", " + nearest.getState());
            }
        }


        // Generate QR for the lot
        String qrId = qrService.generateQr("LOT", lotId, "CREATED");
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
                                 String qrId, String rotatingCode) {
        LocationRequirement.require(latitude, longitude, "accept a lot");
        Lot lot = lotRepository.findByLotId(lotId)
                .orElseThrow(() -> new EntityNotFoundException("Lot", lotId));

        if (!ACCEPTABLE_STATUSES.contains(lot.getStatus())) {
            throw new InvalidStateTransitionException("Lot cannot be accepted in current state: " + lot.getStatus());
        }

        // Validate QR (and the rotating code when the agent scanned it)
        qrService.consumeQr(qrId != null ? qrId : lot.getQrId(), agentUuid, latitude, longitude,
                rotatingCode, "COLLECTING_AGENT");

        lot.setStatus(LotStatus.ACCEPTED);
        lot.setAcceptedAt(Instant.now());
        lot.setAcceptedBy(agentUuid);
        lot.setCurrentCustodianUuid(agentUuid);
        lot.setCurrentCustodianRole("COLLECTING_AGENT");
        lot = lotRepository.save(lot);

        // Generate new QR for next stage
        String newQrId = qrService.generateQr("LOT", lotId, "ACCEPTED");
        lot.setQrId(newQrId);
        lot = lotRepository.save(lot);

        traceEventService.recordEvent(
                ActionType.LOT_ACCEPTED,
                "LOT", lotId,
                agentUuid, "COLLECTING_AGENT",
                LotStatus.CREATED.name(), LotStatus.ACCEPTED.name(),
                latitude, longitude,
                newQrId, null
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
                lot.getAcceptedAt(),
                lot.getCreatedAt(),
                lot.getUpdatedAt(),
                lot.isRecalled(),
                lot.getNotes()
        );
    }
}