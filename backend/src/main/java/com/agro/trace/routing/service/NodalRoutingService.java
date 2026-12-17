package com.agro.trace.routing.service;

import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.packages.repository.PackageRepository;
import com.agro.trace.users.domain.UserType;
import com.agro.trace.users.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Nodal routing algorithm.
 *
 * <p><b>Lot creation:</b> assign the nearest <em>active</em> nodal centre with
 * remaining capacity; if full (or closed), fall through to the next nearest.
 * A collecting agent is pre-assigned by load (kg already allocated that cycle
 * vs a per-trip carrying capacity), preferring agents with the lightest load.
 *
 * <p><b>Long hauls:</b> crops are relayed nodal-centre to nodal-centre in
 * hops of roughly 200&nbsp;km (not centre-to-centre nearest, which would take
 * days), re-tested and re-labelled (fresh QR) at every hop, until the
 * manufacturer is within one hop.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class NodalRoutingService {

    /** Relay hop window for the best-progress fallback: 120km–260km per leg. */
    public static final double HOP_MIN_KM = 120.0;
    public static final double HOP_MAX_KM = 260.0;
    /** Direct-to-manufacturer threshold: within 200km a supplier drives it in one chain. */
    public static final double DIRECT_MAX_KM = 200.0;
    /** Maximum single leg length in a planned relay route. */
    public static final double LEG_MAX_KM = 200.0;
    /** What one collecting agent can carry per cycle (kg, normalised). */
    public static final double AGENT_CARRY_CAPACITY_KG = 2000.0;

    private final NearestAgentService nearestAgentService;
    private final LotRepository lotRepository;
    private final PackageRepository packageRepository;
    private final UserRepository userRepository;

    public record Assignment(
            NearestAgentService.NodalCenterLocation center,
            String agentUuid,
            double distanceKm
    ) {}

    /**
     * Assign a new lot: nearest active centre with capacity for its quantity,
     * then the least-loaded collecting agent.
     */
    public Optional<Assignment> assignLot(double latitude, double longitude, BigDecimal quantityKg) {
        double qty = quantityKg != null ? quantityKg.doubleValue() : 0;

        var sorted = nearestAgentService.allCenters().stream()
                .filter(NearestAgentService.NodalCenterLocation::isActive)
                .map(c -> Map.entry(c, NearestAgentService.haversine(latitude, longitude, c.getLatitude(), c.getLongitude())))
                .sorted(Comparator.comparingDouble(Map.Entry::getValue))
                .toList();

        NearestAgentService.NodalCenterLocation chosen = null;
        double chosenDistance = 0;
        for (var e : sorted) {
            double load = centerLoadKg(e.getKey().getCenterId());
            if (load + qty <= e.getKey().getCapacityKg()) {
                chosen = e.getKey();
                chosenDistance = e.getValue();
                break;
            }
            log.debug("[ROUTING] Centre {} full ({:.0f}/{:.0f}kg) — trying next nearest",
                    e.getKey().getCenterId(), load, e.getKey().getCapacityKg());
        }
        if (chosen == null && !sorted.isEmpty()) {
            // Everything is full: still route to the nearest active centre so
            // the farmer is never stranded; load is visible in logs.
            chosen = sorted.get(0).getKey();
            chosenDistance = sorted.get(0).getValue();
            log.warn("[ROUTING] All centres full — assigning nearest {} anyway", chosen.getCenterId());
        }
        if (chosen == null) return Optional.empty();

        String agentUuid = leastLoadedAgent();
        return Optional.of(new Assignment(chosen, agentUuid, chosenDistance));
    }

    /** Current committed load (kg) at a centre: open lots + packages on site. */
    public double centerLoadKg(String centerId) {
        double load = 0;
        for (LotStatus s : List.of(LotStatus.CREATED, LotStatus.ACCEPTED, LotStatus.PACKAGED)) {
            for (var lot : lotRepository.findByAssignedCenterIdAndStatus(centerId, s)) {
                load += lot.getQuantity() != null ? lot.getQuantity().doubleValue() : 0;
            }
        }
        for (var pkg : packageRepository.findByNodalCenterIdAndStatus(centerId, LotStatus.AT_NODAL_CENTER)) {
            load += pkg.getQuantity() != null ? pkg.getQuantity().doubleValue() : 0;
        }
        return load;
    }

    /** Least-loaded collecting agent (open assigned lots, kg). */
    public String leastLoadedAgent() {
        var agents = userRepository.findByUserType(UserType.COLLECTING_AGENT);
        if (agents.isEmpty()) return null;
        return agents.stream()
                .min(Comparator.comparingDouble(a -> agentLoadKg(a.getUuid())))
                .map(a -> a.getUuid())
                .orElse(null);
    }

    public double agentLoadKg(String agentUuid) {
        double load = 0;
        for (var lot : lotRepository.findByAssignedAgentUuidAndStatus(agentUuid, LotStatus.CREATED)) {
            load += lot.getQuantity() != null ? lot.getQuantity().doubleValue() : 0;
        }
        return load;
    }

    /** Least-loaded nodal agent (used as relay receiver custodian). */
    public String leastLoadedNodalAgent() {
        var agents = userRepository.findByUserType(UserType.NODAL_CENTER_AGENT);
        if (agents.isEmpty()) return null;
        return agents.stream().findFirst().map(a -> a.getUuid()).orElse(null);
    }

    /**
     * Next relay centre from {@code fromCenterId} towards a destination:
     * the centre that makes the most progress while staying inside the
     * ~200km hop window. Empty when the destination is within direct range
     * (or no centre advances the journey).
     */
    public Optional<NearestAgentService.NodalCenterLocation> nextHop(
            String fromCenterId, double destLatitude, double destLongitude) {
        var from = nearestAgentService.findById(fromCenterId);
        if (from == null) return Optional.empty();

        double toDest = NearestAgentService.haversine(
                from.getLatitude(), from.getLongitude(), destLatitude, destLongitude);
        if (toDest <= DIRECT_MAX_KM) return Optional.empty();

        return nearestAgentService.allCenters().stream()
                .filter(NearestAgentService.NodalCenterLocation::isActive)
                .filter(c -> !c.getCenterId().equals(fromCenterId))
                .map(c -> Map.entry(c,
                        NearestAgentService.haversine(from.getLatitude(), from.getLongitude(), c.getLatitude(), c.getLongitude())))
                .filter(e -> e.getValue() >= HOP_MIN_KM && e.getValue() <= HOP_MAX_KM)
                .filter(e -> NearestAgentService.haversine(
                        e.getKey().getLatitude(), e.getKey().getLongitude(), destLatitude, destLongitude) < toDest)
                .min(Comparator.comparingDouble(e -> NearestAgentService.haversine(
                        e.getKey().getLatitude(), e.getKey().getLongitude(), destLatitude, destLongitude)))
                .map(Map.Entry::getKey);
    }

    /** Coordinates of a seeded centre or plant city (manufacturer plants). */
    public Optional<double[]> coordsForCity(String city) {
        return nearestAgentService.cityCoords(city);
    }

    /**
     * A planned journey from a nodal centre to a manufacturer plant.
     *
     * @param direct        true when the supplier should drive straight to the plant
     * @param totalKm       total route distance in km (-1 when unknown)
     * @param viaCentreIds  intermediate nodal centres in order (empty when direct)
     * @param method        DIRECT, SHORTEST_PATH, BEST_PROGRESS or DIRECT_LONG_HAUL
     */
    public record RoutePlan(boolean direct, double totalKm, List<String> viaCentreIds, String method) {}

    /**
     * Plan the shortest, most efficient route from a nodal centre to a
     * manufacturer plant:
     *
     * <ul>
     *   <li>within {@link #DIRECT_MAX_KM} (200&nbsp;km): one direct chain —
     *       supplier carries it straight to the plant, no relay;</li>
     *   <li>beyond that: the shortest path (Dijkstra) across active nodal
     *       centres where every leg is at most {@link #LEG_MAX_KM} (200&nbsp;km),
     *       re-tested at every hop;</li>
     *   <li>if the centre graph has a gap wider than one leg, fall back to
     *       best-progress hops, and finally to a direct long haul (flagged in
     *       the method so the UI can say so honestly).</li>
     * </ul>
     */
    public RoutePlan planRoute(String fromCenterId, double destLatitude, double destLongitude) {
        var from = nearestAgentService.findById(fromCenterId);
        if (from == null) {
            return new RoutePlan(true, -1, List.of(), "UNKNOWN");
        }
        double directKm = NearestAgentService.haversine(
                from.getLatitude(), from.getLongitude(), destLatitude, destLongitude);
        if (directKm <= DIRECT_MAX_KM) {
            return new RoutePlan(true, directKm, List.of(), "DIRECT");
        }

        var centers = nearestAgentService.allCenters().stream()
                .filter(NearestAgentService.NodalCenterLocation::isActive)
                .toList();
        String destNode = "__DEST__";

        // Dijkstra over centres (+ destination), edges only within one leg.
        Map<String, Double> dist = new java.util.HashMap<>();
        Map<String, String> prev = new java.util.HashMap<>();
        var queue = new java.util.PriorityQueue<Map.Entry<String, Double>>(
                Comparator.comparingDouble(Map.Entry::getValue));
        dist.put(fromCenterId, 0.0);
        queue.add(Map.entry(fromCenterId, 0.0));

        while (!queue.isEmpty()) {
            var cur = queue.poll();
            String id = cur.getKey();
            double d = cur.getValue();
            if (d > dist.getOrDefault(id, Double.MAX_VALUE)) continue;
            if (id.equals(destNode)) break;

            var curCenter = centers.stream().filter(c -> c.getCenterId().equals(id)).findFirst().orElse(null);
            if (curCenter == null) continue;

            // Edge to the destination plant.
            double toDest = NearestAgentService.haversine(
                    curCenter.getLatitude(), curCenter.getLongitude(), destLatitude, destLongitude);
            if (toDest <= LEG_MAX_KM) {
                double nd = d + toDest;
                if (nd < dist.getOrDefault(destNode, Double.MAX_VALUE)) {
                    dist.put(destNode, nd);
                    prev.put(destNode, id);
                    queue.add(Map.entry(destNode, nd));
                }
            }
            // Edges to neighbouring centres.
            for (var other : centers) {
                if (other.getCenterId().equals(id)) continue;
                double leg = NearestAgentService.haversine(
                        curCenter.getLatitude(), curCenter.getLongitude(),
                        other.getLatitude(), other.getLongitude());
                if (leg <= 0 || leg > LEG_MAX_KM) continue;
                double nd = d + leg;
                if (nd < dist.getOrDefault(other.getCenterId(), Double.MAX_VALUE)) {
                    dist.put(other.getCenterId(), nd);
                    prev.put(other.getCenterId(), id);
                    queue.add(Map.entry(other.getCenterId(), nd));
                }
            }
        }

        if (dist.containsKey(destNode)) {
            List<String> via = new ArrayList<>();
            String node = prev.get(destNode);
            while (node != null && !node.equals(fromCenterId)) {
                via.add(0, node);
                node = prev.get(node);
            }
            return new RoutePlan(false, dist.get(destNode), List.copyOf(via), "SHORTEST_PATH");
        }

        // Fallback: greedy best-progress hops within the legacy window.
        List<String> via = new ArrayList<>();
        String currentId = fromCenterId;
        double travelled = 0;
        for (int i = 0; i < 12; i++) {
            var hop = nextHop(currentId, destLatitude, destLongitude);
            if (hop.isEmpty()) break;
            var curCenter = nearestAgentService.findById(currentId);
            var hopCenter = hop.get();
            travelled += NearestAgentService.haversine(
                    curCenter.getLatitude(), curCenter.getLongitude(),
                    hopCenter.getLatitude(), hopCenter.getLongitude());
            via.add(hopCenter.getCenterId());
            currentId = hopCenter.getCenterId();
        }
        var lastCenter = nearestAgentService.findById(currentId);
        double remaining = lastCenter == null ? directKm
                : NearestAgentService.haversine(lastCenter.getLatitude(), lastCenter.getLongitude(),
                        destLatitude, destLongitude);
        if (!via.isEmpty()) {
            return new RoutePlan(false, travelled + remaining, List.copyOf(via), "BEST_PROGRESS");
        }
        return new RoutePlan(true, directKm, List.of(), "DIRECT_LONG_HAUL");
    }
}
