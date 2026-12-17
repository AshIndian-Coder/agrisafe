package com.agro.trace.bundles.service;

import com.agro.trace.bundles.domain.Bundle;
import com.agro.trace.bundles.domain.BundleLoad;
import com.agro.trace.bundles.domain.BundleLoadItem;
import com.agro.trace.bundles.dto.BundleLoadResponse;
import com.agro.trace.bundles.dto.BundleResponse;
import com.agro.trace.bundles.repository.BundleLoadItemRepository;
import com.agro.trace.bundles.repository.BundleLoadRepository;
import com.agro.trace.bundles.repository.BundleRepository;
import com.agro.trace.common.domain.ActionType;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.common.exception.InvalidStateTransitionException;
import com.agro.trace.common.validation.LocationRequirement;
import com.agro.trace.qr.service.QrService;
import com.agro.trace.traceability.service.TraceEventService;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.domain.UserType;
import com.agro.trace.users.repository.UserRepository;
import com.agro.trace.transfers.service.TransferOtpService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Bundle loads: one QR and one transfer OTP for a group of bundles.
 *
 * <p>Two legs:
 * <ol>
 *   <li><b>SUPPLIER_TO_DISTRIBUTOR</b> — a supplier groups bundles it carries
 *       and hands the load to a distribution centre in one scan.</li>
 *   <li><b>DISTRIBUTOR_TO_RETAILER</b> — the distribution centre groups bundles
 *       for one retailer. A supplier carrier moves the load, then hands it to
 *       the retailer, who accepts the load once and scans each bundle.</li>
 * </ol>
 *
 * <p>Custody of each bundle is still stamped individually; the load only
 * orchestrates the bulk handover and holds the single OTP.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class BundleLoadService {

    public static final String LEG_SUPPLIER_TO_DISTRIBUTOR = "SUPPLIER_TO_DISTRIBUTOR";
    public static final String LEG_DISTRIBUTOR_TO_RETAILER = "DISTRIBUTOR_TO_RETAILER";

    public static final String STATUS_OPEN = "OPEN";
    public static final String STATUS_IN_TRANSIT = "IN_TRANSIT";
    public static final String STATUS_CARRIER_RECEIVED = "CARRIER_RECEIVED";
    public static final String STATUS_IN_TRANSIT_TO_RETAILER = "IN_TRANSIT_TO_RETAILER";
    public static final String STATUS_RECEIVED = "RECEIVED";
    public static final String STATUS_CANCELLED = "CANCELLED";

    private final BundleLoadRepository loadRepository;
    private final BundleLoadItemRepository itemRepository;
    private final BundleRepository bundleRepository;
    private final UserRepository userRepository;
    private final QrService qrService;
    private final TraceEventService traceEventService;
    private final TransferOtpService transferOtpService;

    // ── Create ─────────────────────────────────────────────────────────

    @Transactional
    public BundleLoadResponse createLoad(List<String> bundleIds, String creatorUuid, String receiverUuid,
                                         BigDecimal latitude, BigDecimal longitude, String locationName) {
        if (bundleIds == null || bundleIds.isEmpty()) {
            throw new BusinessException("LOAD_EMPTY", "Select at least one bundle for the load.", 400);
        }
        User creator = requireUser(creatorUuid);
        String leg;
        String receiverRole = null;
        if (creator.getUserType() == UserType.SUPPLIER) {
            leg = LEG_SUPPLIER_TO_DISTRIBUTOR;
        } else if (creator.getUserType() == UserType.DISTRIBUTOR_EMPLOYEE) {
            leg = LEG_DISTRIBUTOR_TO_RETAILER;
            if (receiverUuid == null || receiverUuid.isBlank()) {
                throw new BusinessException("RECEIVER_REQUIRED",
                        "Choose the retailer this load is for.", 400);
            }
            User retailer = requireUser(receiverUuid);
            if (retailer.getUserType() != UserType.RETAILER) {
                throw new BusinessException("INVALID_RECEIVER",
                        "A distribution load can only be sent to a retailer.", 400);
            }
            receiverRole = "RETAILER";
        } else {
            throw new BusinessException("LOAD_NOT_ALLOWED",
                    "Only a supplier or a distribution centre can create a bundle load.", 403);
        }

        List<String> unique = bundleIds.stream().distinct().toList();
        LotStatus required = creator.getUserType() == UserType.SUPPLIER
                ? LotStatus.AT_SUPPLIER : LotStatus.AT_DISTRIBUTOR;
        for (String id : unique) {
            Bundle bundle = requireBundle(id);
            if (bundle.isQuarantined() || bundle.isRecalled()) {
                throw new InvalidStateTransitionException("Bundle " + id + " is quarantined or recalled.");
            }
            if (!creatorUuid.equals(bundle.getCurrentCustodianUuid())) {
                throw new InvalidStateTransitionException("Bundle " + id + " is not in your custody.");
            }
            if (bundle.getStatus() != required) {
                throw new InvalidStateTransitionException(
                        "Bundle " + id + " is not ready for a load (current: " + bundle.getStatus() + ").");
            }
            if (isInActiveLoad(id)) {
                throw new BusinessException("BUNDLE_IN_LOAD",
                        "Bundle " + id + " is already in an open load.", 400);
            }
        }

        String loadId = "LOAD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        BundleLoad load = new BundleLoad();
        load.setLoadId(loadId);
        load.setLeg(leg);
        load.setStatus(STATUS_OPEN);
        load.setCreatedByUuid(creatorUuid);
        load.setReceiverUuid(receiverUuid);
        load.setReceiverRole(receiverRole);
        load.setTotalBundles(unique.size());
        load.setCapacityKg(creator.getVehicleCapacityKg());
        load = loadRepository.save(load);
        load.setQrId(qrService.generateQr("BUNDLE_LOAD", loadId, "OPEN"));
        load = loadRepository.save(load);

        for (String id : unique) {
            BundleLoadItem item = new BundleLoadItem();
            item.setLoadId(loadId);
            item.setBundleId(id);
            itemRepository.save(item);
        }

        traceEventService.recordEvent(
                ActionType.BUNDLE_CREATED, "BUNDLE_LOAD", loadId,
                creatorUuid, roleOf(creator),
                null, STATUS_OPEN,
                latitude, longitude, load.getQrId(),
                "{\"bundles\":" + unique.size() + ",\"leg\":\"" + leg + "\"}", locationName);

        log.info("Bundle load {} created by {} with {} bundles ({})", loadId, creatorUuid, unique.size(), leg);
        return toResponse(load);
    }

    // ── Dispatch ───────────────────────────────────────────────────────

    @Transactional
    public BundleLoadResponse dispatchLoad(String loadId, String actorUuid, String receiverUuid,
                                           BigDecimal latitude, BigDecimal longitude, String locationName) {
        LocationRequirement.require(latitude, longitude, "dispatch a bundle load");

        BundleLoad load = requireLoad(loadId);
        if (!STATUS_OPEN.equals(load.getStatus())) {
            throw new InvalidStateTransitionException(
                    "Load " + loadId + " is not open (current: " + load.getStatus() + ").");
        }
        if (!actorUuid.equals(load.getCreatedByUuid())) {
            throw new InvalidStateTransitionException("Only the load's creator can dispatch it.");
        }
        User actor = requireUser(actorUuid);
        List<BundleLoadItem> items = itemRepository.findByLoadId(loadId);

        if (LEG_SUPPLIER_TO_DISTRIBUTOR.equals(load.getLeg())) {
            if (receiverUuid == null || receiverUuid.isBlank()) {
                throw new BusinessException("RECEIVER_REQUIRED",
                        "Choose the distribution centre receiving this load.", 400);
            }
            User receiver = requireUser(receiverUuid);
            if (receiver.getUserType() != UserType.DISTRIBUTOR_EMPLOYEE) {
                throw new BusinessException("INVALID_RECEIVER",
                        "A supplier load can only go to a distribution centre.", 400);
            }
            for (BundleLoadItem item : items) {
                Bundle bundle = requireBundle(item.getBundleId());
                if (bundle.getStatus() != LotStatus.AT_SUPPLIER
                        || !actorUuid.equals(bundle.getCurrentCustodianUuid())) {
                    throw new InvalidStateTransitionException(
                            "Bundle " + bundle.getBundleId() + " is no longer in your custody.");
                }
                bundle.setStatus(LotStatus.IN_TRANSIT);
                bundle.setCurrentCustodianUuid(receiverUuid);
                bundle.setCurrentCustodianRole("DISTRIBUTOR_EMPLOYEE");
                bundleRepository.save(bundle);
            }
            load.setReceiverUuid(receiverUuid);
            load.setReceiverRole("DISTRIBUTOR_EMPLOYEE");
            load.setCarrierUuid(actorUuid);
        } else {
            User retailer = requireUser(load.getReceiverUuid());
            if (retailer.getUserType() != UserType.RETAILER) {
                throw new InvalidStateTransitionException("This load's retailer no longer exists.");
            }
            for (BundleLoadItem item : items) {
                Bundle bundle = requireBundle(item.getBundleId());
                if (bundle.getStatus() != LotStatus.AT_DISTRIBUTOR
                        || !actorUuid.equals(bundle.getCurrentCustodianUuid())) {
                    throw new InvalidStateTransitionException(
                            "Bundle " + bundle.getBundleId() + " is no longer in your custody.");
                }
                // Direct to the retailer: no supplier in between.
                bundle.setStatus(LotStatus.IN_TRANSIT);
                bundle.setCurrentCustodianUuid(load.getReceiverUuid());
                bundle.setCurrentCustodianRole("RETAILER");
                bundle.setNextDestinationUuid(load.getReceiverUuid());
                bundle.setNextDestinationRole("RETAILER");
                bundleRepository.save(bundle);
            }
            load.setCarrierUuid(null);
        }

        load.setStatus(LEG_SUPPLIER_TO_DISTRIBUTOR.equals(load.getLeg())
                ? STATUS_IN_TRANSIT : STATUS_IN_TRANSIT_TO_RETAILER);
        load = loadRepository.save(load);
        // One scan of the load QR by its receiver.
        qrService.renewStage(load.getQrId(), load.getStatus(), 1,
                LEG_SUPPLIER_TO_DISTRIBUTOR.equals(load.getLeg())
                        ? "DISTRIBUTOR_EMPLOYEE" : "RETAILER",
                null);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "BUNDLE_LOAD", loadId,
                actorUuid, roleOf(actor),
                STATUS_OPEN, load.getStatus(),
                latitude, longitude, load.getQrId(),
                "{\"toReceiver\":\"" + receiverUuid + "\",\"bundles\":" + items.size() + "}",
                locationName);

        log.info("Bundle load {} dispatched by {} towards {}", loadId, actorUuid, receiverUuid);
        return toResponse(load);
    }

    // ── Receive / hand on ──────────────────────────────────────────────

    @Transactional
    public BundleLoadResponse receiveLoad(String loadId, String receiverUuid, String qrId,
                                          BigDecimal latitude, BigDecimal longitude, String locationName) {
        LocationRequirement.require(latitude, longitude, "receive a bundle load");

        BundleLoad load = requireLoad(loadId);
        User receiver = requireUser(receiverUuid);

        // One OTP covers every bundle in the load.
        transferOtpService.requireVerifiedOtp(receiverUuid, loadId);

        if (qrId == null || qrId.isBlank()) qrId = load.getQrId();
        if (load.getQrId() != null && !load.getQrId().equals(qrId)) {
            throw new BusinessException("QR_MISMATCH",
                    "This QR code does not belong to load " + loadId + ".", 400);
        }

        List<BundleLoadItem> items = itemRepository.findByLoadId(loadId);
        String previous = load.getStatus();
        String role = roleOf(receiver);

        if (LEG_SUPPLIER_TO_DISTRIBUTOR.equals(load.getLeg())) {
            if (receiver.getUserType() != UserType.DISTRIBUTOR_EMPLOYEE
                    || !receiverUuid.equals(load.getReceiverUuid())
                    || !STATUS_IN_TRANSIT.equals(load.getStatus())) {
                throw new InvalidStateTransitionException("This load is not awaiting your receipt.");
            }
            qrService.consumeQr(qrId, receiverUuid, latitude, longitude, role);
            for (BundleLoadItem item : items) {
                Bundle bundle = requireBundle(item.getBundleId());
                bundle.setStatus(LotStatus.AT_DISTRIBUTOR);
                bundle.setCurrentCustodianUuid(receiverUuid);
                bundle.setCurrentCustodianRole("DISTRIBUTOR_EMPLOYEE");
                bundleRepository.save(bundle);
            }
            load.setStatus(STATUS_RECEIVED);
        } else if (receiver.getUserType() == UserType.RETAILER) {
            if (!receiverUuid.equals(load.getReceiverUuid())
                    || !STATUS_IN_TRANSIT_TO_RETAILER.equals(load.getStatus())) {
                throw new InvalidStateTransitionException("This load is not awaiting your acceptance.");
            }
            qrService.consumeQr(qrId, receiverUuid, latitude, longitude, role);
            // The load is accepted; each bundle is then scanned individually.
            load.setStatus(STATUS_RECEIVED);
        } else {
            throw new BusinessException("LOAD_NOT_ALLOWED",
                    "You are not a party to this load.", 403);
        }

        load = loadRepository.save(load);

        traceEventService.recordEvent(
                ActionType.CUSTODY_TRANSFERRED, "BUNDLE_LOAD", loadId,
                receiverUuid, role,
                previous, load.getStatus(),
                latitude, longitude, load.getQrId(),
                "{\"bundles\":" + items.size() + "}", locationName);

        log.info("Bundle load {} received by {} ({})", loadId, receiverUuid, load.getStatus());
        return toResponse(load);
    }

    // ── Queries used by the per-bundle flows ───────────────────────────

    /**
     * True while a bundle belongs to a load that is still being moved. The
     * individual bundle endpoints refuse to move it in that case, so a load
     * cannot be broken apart by a stray scan.
     */
    public boolean isInActiveLoad(String bundleId) {
        BundleLoadItem item = itemRepository.findFirstByBundleIdOrderByIdDesc(bundleId).orElse(null);
        if (item == null) return false;
        BundleLoad load = loadRepository.findByLoadId(item.getLoadId()).orElse(null);
        return load != null
                && !STATUS_RECEIVED.equals(load.getStatus())
                && !STATUS_CANCELLED.equals(load.getStatus());
    }

    /**
     * True when this retailer already accepted the load that carried the
     * bundle: the load OTP then covers the individual bundle scans.
     */
    public boolean hasReceivedLoadCovering(String bundleId, String retailerUuid) {
        BundleLoadItem item = itemRepository.findFirstByBundleIdOrderByIdDesc(bundleId).orElse(null);
        if (item == null) return false;
        BundleLoad load = loadRepository.findByLoadId(item.getLoadId()).orElse(null);
        return load != null
                && STATUS_RECEIVED.equals(load.getStatus())
                && LEG_DISTRIBUTOR_TO_RETAILER.equals(load.getLeg())
                && retailerUuid.equals(load.getReceiverUuid());
    }

    public List<BundleLoadResponse> getLoads(String userUuid) {
        return loadRepository
                .findByCreatedByUuidOrCarrierUuidOrReceiverUuidOrderByCreatedAtDesc(
                        userUuid, userUuid, userUuid)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public BundleLoadResponse getLoad(String loadId) {
        return toResponse(requireLoad(loadId));
    }

    // ── Internals ──────────────────────────────────────────────────────

    private String roleOf(User user) {
        return user.getUserType() != null ? user.getUserType().name() : null;
    }

    private User requireUser(String uuid) {
        return userRepository.findByUuid(uuid)
                .orElseThrow(() -> new EntityNotFoundException("User", uuid));
    }

    private Bundle requireBundle(String bundleId) {
        return bundleRepository.findByBundleId(bundleId)
                .orElseThrow(() -> new EntityNotFoundException("Bundle", bundleId));
    }

    private BundleLoad requireLoad(String loadId) {
        return loadRepository.findByLoadId(loadId)
                .orElseThrow(() -> new EntityNotFoundException("BundleLoad", loadId));
    }

    private BundleLoadResponse toResponse(BundleLoad load) {
        List<BundleResponse> bundles = itemRepository.findByLoadId(load.getLoadId()).stream()
                .map(it -> bundleRepository.findByBundleId(it.getBundleId()).orElse(null))
                .filter(java.util.Objects::nonNull)
                .map(this::toBundleResponse)
                .toList();
        return new BundleLoadResponse(
                load.getLoadId(), load.getQrId(), load.getLeg(), load.getStatus(),
                load.getCreatedByUuid(), load.getCarrierUuid(), load.getReceiverUuid(),
                load.getReceiverRole(), load.getTotalBundles(), load.getCapacityKg(),
                load.getCreatedAt(), bundles);
    }

    private BundleResponse toBundleResponse(Bundle bundle) {
        return new BundleResponse(
                bundle.getBundleId(), bundle.getManufacturerLotId(), bundle.getBundleType(),
                bundle.getQuantity(), bundle.getUnit(), bundle.getStatus(),
                bundle.getCurrentCustodianUuid(), bundle.getCurrentCustodianRole(),
                bundle.getQrId(), bundle.getItemQrId(),
                bundle.isRecalled(), bundle.isQuarantined(),
                bundle.isRetailerReceived(), bundle.isDistributorVerified(),
                bundle.getNextDestinationUuid(), bundle.getNextDestinationRole(),
                bundle.getNotes(), bundle.getCreatedAt());
    }
}
