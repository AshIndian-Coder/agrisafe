package com.agro.trace.traceability.service;

import com.agro.trace.common.domain.ActionType;
import com.agro.trace.common.dto.PagedResponse;
import com.agro.trace.traceability.domain.TraceEvent;
import com.agro.trace.traceability.repository.TraceEventRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class TraceEventService {

    private final TraceEventRepository traceEventRepository;
    private final ObjectMapper objectMapper;
    private final com.agro.trace.users.repository.UserRepository userRepository;

    @Transactional
    public TraceEvent recordEvent(
            ActionType action,
            String objectType,
            String objectId,
            String actorUuid,
            String actorRole,
            String previousState,
            String newState,
            BigDecimal latitude,
            BigDecimal longitude,
            String qrId,
            String metadataJson) {
        return recordEvent(action, objectType, objectId, actorUuid, actorRole,
                previousState, newState, latitude, longitude, qrId, metadataJson, null);
    }

    @Transactional
    public TraceEvent recordEvent(
            ActionType action,
            String objectType,
            String objectId,
            String actorUuid,
            String actorRole,
            String previousState,
            String newState,
            BigDecimal latitude,
            BigDecimal longitude,
            String qrId,
            String metadataJson,
            String locationName) {

        String eventId = "EVT-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();

        TraceEvent event = new TraceEvent();
        event.setEventId(eventId);
        event.setObjectType(objectType);
        event.setObjectId(objectId);
        event.setActorUuid(actorUuid);
        event.setActorRole(actorRole);
        event.setAction(action);
        event.setPreviousState(previousState);
        event.setNewState(newState);
        event.setEventTimestamp(Instant.now());
        event.setLatitude(latitude);
        event.setLongitude(longitude);
        event.setLocationName(locationName);
        event.setQrId(qrId);
        event.setMetadataJson(metadataJson);
        event.setTraceId(MDC.get("correlationId"));

        // Generate event hash for integrity
        event.setEventHash(generateEventHash(event));

        event = traceEventRepository.save(event);

        log.debug("Trace event recorded: {} - {}:{} -> {}", eventId, objectType, objectId, action);
        return event;
    }

    public PagedResponse<TraceEvent> getObjectTrace(String objectType, String objectId, Pageable pageable) {
        Page<TraceEvent> events = traceEventRepository
                .findByObjectTypeAndObjectIdOrderByEventTimestampDesc(objectType, objectId, pageable);
        enrichActorNames(events.getContent());
        return PagedResponse.from(events);
    }

    public List<TraceEvent> getObjectTraceAll(String objectType, String objectId) {
        List<TraceEvent> events = traceEventRepository.findByObjectTypeAndObjectIdOrderByEventTimestampAsc(objectType, objectId);
        enrichActorNames(events);
        return events;
    }

    public PagedResponse<TraceEvent> getActorTrace(String actorUuid, Pageable pageable) {
        Page<TraceEvent> events = traceEventRepository.findByActorUuidOrderByEventTimestampDesc(actorUuid, pageable);
        enrichActorNames(events.getContent());
        return PagedResponse.from(events);
    }

    /** Resolve each actor's display name so timelines show who scanned/moved what. */
    private void enrichActorNames(List<TraceEvent> events) {
        if (events.isEmpty()) return;
        java.util.Map<String, String> names = new java.util.HashMap<>();
        for (TraceEvent e : events) {
            String uuid = e.getActorUuid();
            if (uuid == null || "SYSTEM".equalsIgnoreCase(uuid) || names.containsKey(uuid)) continue;
            names.put(uuid, userRepository.findByUuid(uuid)
                    .map(u -> u.getName())
                    .orElse(null));
        }
        for (TraceEvent e : events) {
            e.setActorName(names.get(e.getActorUuid()));
        }
    }

    private String generateEventHash(TraceEvent event) {
        try {
            String serialized = event.getEventId() + "|" +
                    event.getObjectType() + "|" +
                    event.getObjectId() + "|" +
                    event.getActorUuid() + "|" +
                    event.getAction() + "|" +
                    event.getEventTimestamp();
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(serialized.getBytes());
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            log.error("SHA-256 not available", e);
            return UUID.randomUUID().toString();
        }
    }
}