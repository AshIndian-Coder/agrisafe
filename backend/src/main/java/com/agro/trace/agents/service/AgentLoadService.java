package com.agro.trace.agents.service;

import com.agro.trace.agents.domain.AgentTrip;
import com.agro.trace.agents.dto.IssuedTripOtpResponse;
import com.agro.trace.agents.dto.TripSummaryResponse;
import com.agro.trace.agents.repository.AgentTripRepository;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.lots.domain.Lot;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.organizations.repository.OrganizationRepository;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

/**
 * Collecting-agent loads.
 *
 * <p>An agent's vehicle carries many lots at once, up to its capacity in
 * kg (default 1000 kg). Every accepted lot joins the agent's open load;
 * at the nodal centre the whole load is verified with ONE unified OTP
 * (instead of one OTP per lot), and the centre downloads a load report
 * listing the accepted and rejected lots. Per-lot QR scanning at receipt
 * is unchanged — the OTP only stops binding the handover to one lot.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AgentLoadService {

    public static final BigDecimal DEFAULT_CAPACITY_KG = new BigDecimal("1000");

    private final AgentTripRepository tripRepository;
    private final LotRepository lotRepository;
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final com.agro.trace.transfers.service.TransferOtpService transferOtpService;

    /** The unified OTP is stored with every other transfer OTP, keyed by this id. */
    private static String tripObjectId(Long tripId) {
        return "TRIP-" + tripId;
    }

    /** Convert a lot quantity to kilograms for capacity accounting. */
    public static BigDecimal toKg(BigDecimal quantity, String unit) {
        if (quantity == null) return BigDecimal.ZERO;
        String u = unit == null ? "" : unit.trim().toLowerCase(Locale.ROOT);
        if (u.contains("quintal")) return quantity.multiply(new BigDecimal("100"));
        if (u.contains("tonne") || u.contains("tons") || u.equals("t")) {
            return quantity.multiply(new BigDecimal("1000"));
        }
        if (u.contains("gram")) return quantity.divide(new BigDecimal("1000"));
        return quantity; // kg / litres / unknown units count at face value
    }

    private BigDecimal capacityFor(String agentUuid) {
        return userRepository.findByUuid(agentUuid)
                .map(User::getVehicleCapacityKg)
                .filter(c -> c != null && c.signum() > 0)
                .orElse(DEFAULT_CAPACITY_KG);
    }

    /** The agent's open load, created on first use. */
    @Transactional
    public AgentTrip currentOpenTrip(String agentUuid) {
        return tripRepository.findFirstByAgentUuidAndStatusOrderByCreatedAtDesc(agentUuid, "OPEN")
                .orElseGet(() -> {
                    AgentTrip trip = new AgentTrip();
                    trip.setAgentUuid(agentUuid);
                    trip.setCapacityKg(capacityFor(agentUuid));
                    trip.setTotalKg(BigDecimal.ZERO);
                    trip.setStatus("OPEN");
                    return tripRepository.save(trip);
                });
    }

    /**
     * Pre-flight check before the farmer QR is consumed: the load must
     * physically fit in the vehicle.
     */
    @Transactional
    public void checkCapacityFor(String agentUuid, Lot lot) {
        if (lot.getTripId() != null) return;
        AgentTrip trip = currentOpenTrip(agentUuid);
        BigDecimal needed = toKg(lot.getQuantity(), lot.getUnit());
        BigDecimal total = trip.getTotalKg() != null ? trip.getTotalKg() : BigDecimal.ZERO;
        if (total.add(needed).compareTo(trip.getCapacityKg()) > 0) {
            throw new BusinessException("VEHICLE_CAPACITY_FULL",
                    "This load is full: the vehicle carries " + trip.getCapacityKg().toPlainString()
                            + " kg and already holds " + total.toPlainString()
                            + " kg. Deliver the current load at the nodal centre before collecting more.",
                    400);
        }
    }

    /** Attach an accepted lot to the agent's open load. */
    @Transactional
    public void assignLotToTrip(String agentUuid, Lot lot) {
        if (lot.getTripId() != null) return;
        AgentTrip trip = currentOpenTrip(agentUuid);
        lot.setTripId(trip.getId());
        if (trip.getNodalCenterId() == null) {
            trip.setNodalCenterId(lot.getAssignedCenterId());
        }
        BigDecimal total = trip.getTotalKg() != null ? trip.getTotalKg() : BigDecimal.ZERO;
        trip.setTotalKg(total.add(toKg(lot.getQuantity(), lot.getUnit())));
        tripRepository.save(trip);
        lotRepository.save(lot);
    }

    /** Issue the single OTP that verifies the whole load at the centre. */
    @Transactional
    public IssuedTripOtpResponse issueOtp(String agentUuid) {
        AgentTrip trip = currentOpenTrip(agentUuid);
        boolean hasLots = lotRepository.findByTripIdOrderByAcceptedAtAsc(trip.getId()).stream()
                .anyMatch(l -> l.getStatus() == LotStatus.ACCEPTED);
        if (!hasLots) {
            throw new BusinessException("LOAD_EMPTY",
                    "No accepted lots are in the current load yet. Collect a lot first.", 400);
        }
        var issued = transferOtpService.createOtp(
                agentUuid, null, "TRIP", List.of(tripObjectId(trip.getId())));
        return new IssuedTripOtpResponse(trip.getId(), issued.otp(), issued.expiresAt());
    }

    /** Verify the unified load OTP entered by the nodal centre. */
    @Transactional
    public TripSummaryResponse verifyOtp(String nodalUuid, Long tripId, String otp) {
        AgentTrip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new BusinessException("TRIP_NOT_FOUND", "Load not found: " + tripId, 404));
        transferOtpService.verifyOtp(nodalUuid, tripObjectId(tripId), otp);
        log.info("Load {} OTP verified by nodal centre agent {}", tripId, nodalUuid);
        return toSummary(trip);
    }

    /** Guard for receive-at-nodal: the lot's load must be OTP-verified. */
    public void requireTripVerified(Long tripId, String nodalUuid) {
        // One code covers every lot in the load, so it is checked once per
        // lot but not spent until the load is finished.
        transferOtpService.requireVerifiedOtp(nodalUuid, tripObjectId(tripId), true);
    }

    public boolean isTripVerified(Long tripId) {
        if (tripId == null) return false;
        return tripRepository.findById(tripId).map(this::isVerified).orElse(false);
    }

    private boolean isVerified(AgentTrip trip) {
        return transferOtpService.isVerified(tripObjectId(trip.getId()));
    }

    /** After a lot is received: close completed loads. */
    @Transactional
    public void onLotDelivered(Lot lot) {
        if (lot.getTripId() == null) return;
        boolean remaining = lotRepository.findByTripIdOrderByAcceptedAtAsc(lot.getTripId()).stream()
                .anyMatch(l -> l.getStatus() == LotStatus.ACCEPTED);
        if (!remaining) {
            tripRepository.findById(lot.getTripId()).ifPresent(trip -> {
                if (!"DELIVERED".equals(trip.getStatus())) {
                    trip.setStatus("DELIVERED");
                    trip.setDeliveredAt(Instant.now());
                    tripRepository.save(trip);
                    log.info("Load {} fully delivered at {}", trip.getId(), trip.getNodalCenterId());
                }
            });
        }
    }

    /** The agent's current open load summary (null when nothing is open). */
    public TripSummaryResponse currentTripSummary(String agentUuid) {
        return tripRepository.findFirstByAgentUuidAndStatusOrderByCreatedAtDesc(agentUuid, "OPEN")
                .map(this::toSummary)
                .orElse(null);
    }

    /** Loads still being carried, for the nodal centre desk. */
    public List<TripSummaryResponse> incomingLoads() {
        return tripRepository.findByStatusOrderByCreatedAtDesc("OPEN").stream()
                .filter(t -> lotRepository.findByTripIdOrderByAcceptedAtAsc(t.getId()).stream()
                        .anyMatch(l -> l.getStatus() == LotStatus.ACCEPTED))
                .map(this::toSummary)
                .toList();
    }

    public TripSummaryResponse getTripSummary(Long tripId) {
        AgentTrip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new BusinessException("TRIP_NOT_FOUND", "Load not found: " + tripId, 404));
        return toSummary(trip);
    }

    private TripSummaryResponse toSummary(AgentTrip trip) {
        String agentName = userRepository.findByUuid(trip.getAgentUuid())
                .map(u -> u.getName() != null ? u.getName() : u.getEmail())
                .orElse(trip.getAgentUuid());

        List<TripSummaryResponse.TripLotLine> accepted =
                lotRepository.findByTripIdOrderByAcceptedAtAsc(trip.getId()).stream()
                        .map(this::toLine)
                        .toList();

        Instant windowStart = trip.getCreatedAt();
        Instant windowEnd = trip.getDeliveredAt() != null ? trip.getDeliveredAt() : Instant.now();
        List<TripSummaryResponse.TripLotLine> rejected =
                lotRepository.findByRejectedByOrderByRejectedAtAsc(trip.getAgentUuid()).stream()
                        .filter(l -> l.getRejectedAt() != null
                                && (windowStart == null || !l.getRejectedAt().isBefore(windowStart))
                                && !l.getRejectedAt().isAfter(windowEnd))
                        .map(this::toLine)
                        .toList();

        var latestOtp = transferOtpService.latest(tripObjectId(trip.getId())).orElse(null);
        return new TripSummaryResponse(
                trip.getId(),
                trip.getAgentUuid(),
                agentName,
                trip.getNodalCenterId(),
                trip.getCapacityKg(),
                trip.getTotalKg(),
                trip.getStatus(),
                isVerified(trip),
                latestOtp != null ? latestOtp.getVerifiedAt() : null,
                latestOtp != null ? latestOtp.getExpiresAt() : null,
                trip.getCreatedAt(),
                trip.getDeliveredAt(),
                accepted,
                rejected
        );
    }

    private TripSummaryResponse.TripLotLine toLine(Lot lot) {
        User farmer = userRepository.findByUuid(lot.getFarmerUuid()).orElse(null);
        String farmerName = farmer != null
                ? (farmer.getName() != null ? farmer.getName() : farmer.getEmail())
                : lot.getFarmerUuid();
        String farmName = farmerName;
        if (farmer != null && farmer.getOrganizationId() != null) {
            farmName = organizationRepository.findById(farmer.getOrganizationId())
                    .map(org -> org.getTradeName() != null ? org.getTradeName() : org.getLegalName())
                    .orElse(farmerName);
        }
        String location = lot.getOriginAddress();
        if ((location == null || location.isBlank()) && lot.getOriginLatitude() != null) {
            location = lot.getOriginLatitude().toPlainString() + ", " + lot.getOriginLongitude().toPlainString();
        }
        Instant when = lot.getStatus() == LotStatus.REJECTED
                ? lot.getRejectedAt()
                : (lot.getAcceptedAt() != null ? lot.getAcceptedAt() : lot.getCreatedAt());
        return new TripSummaryResponse.TripLotLine(
                lot.getLotId(),
                farmerName,
                farmName,
                lot.getQuantity(),
                lot.getUnit(),
                toKg(lot.getQuantity(), lot.getUnit()),
                lot.getStatus() != null ? lot.getStatus().name() : "",
                when,
                location,
                lot.getRejectedReason()
        );
    }

}
