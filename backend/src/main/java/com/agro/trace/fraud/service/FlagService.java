package com.agro.trace.fraud.service;

import com.agro.trace.blockchain.BlockchainAnchorService;
import com.agro.trace.common.domain.FlagSeverity;
import com.agro.trace.common.dto.PagedResponse;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.fraud.domain.Flag;
import com.agro.trace.fraud.repository.FlagRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class FlagService {

    private final FlagRepository flagRepository;
    private final BlockchainAnchorService blockchainAnchorService;

    @Transactional
    public Flag createFlag(String flagType, FlagSeverity severity, String entityType, String entityId,
                           String actorUuid, String description, String evidenceJson) {
        String flagId = "FLG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        Flag flag = new Flag();
        flag.setFlagId(flagId);
        flag.setFlagType(flagType);
        flag.setSeverity(severity);
        flag.setEntityType(entityType);
        flag.setEntityId(entityId);
        flag.setActorUuid(actorUuid);
        flag.setDescription(description);
        flag.setEvidenceJson(evidenceJson);
        flag.setStatus("OPEN");

        flag = flagRepository.save(flag);

        log.warn("Flag created: {} type={} entity={}:{} severity={}",
                flagId, flagType, entityType, entityId, severity);

        // Anchor the flag on-chain so the investigation trail is tamper-evident.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("flagId", flagId);
        anchorPayload.put("flagType", flagType);
        anchorPayload.put("severity", severity != null ? severity.name() : null);
        anchorPayload.put("entityType", entityType);
        anchorPayload.put("entityId", entityId);
        anchorPayload.put("actorUuid", actorUuid);

        var anchorRef = blockchainAnchorService.anchorFlag(flagId, flagType, actorUuid, anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            flag.setBlockchainRef(chainRef);
            flag = flagRepository.save(flag);
        }

        return flag;
    }

    @Transactional
    public Flag assignInvestigator(String flagId, String investigatorUuid) {
        Flag flag = findByFlagId(flagId);
        flag.setAssignedInvestigatorUuid(investigatorUuid);
        flag.setStatus("INVESTIGATING");
        return flagRepository.save(flag);
    }

    @Transactional
    public Flag resolveFlag(String flagId, String resolution) {
        Flag flag = findByFlagId(flagId);
        flag.setStatus("RESOLVED");
        flag.setResolution(resolution);
        flag.setResolvedAt(Instant.now());
        return flagRepository.save(flag);
    }

    public Flag getFlag(String flagId) {
        return findByFlagId(flagId);
    }

    private Flag findByFlagId(String flagId) {
        var byBusinessId = flagRepository.findByFlagId(flagId);
        if (byBusinessId.isPresent()) {
            return byBusinessId.get();
        }
        // Tolerate clients sending the numeric database id.
        try {
            long numericId = Long.parseLong(flagId);
            var byNumericId = flagRepository.findById(numericId);
            if (byNumericId.isPresent()) {
                return byNumericId.get();
            }
        } catch (NumberFormatException ignored) {
            // fall through to the not-found error below
        }
        throw new EntityNotFoundException("Flag", flagId);
    }

    public PagedResponse<Flag> getAllFlags(Pageable pageable) {
        Page<Flag> flags = flagRepository.findAllByOrderByCreatedAtDesc(pageable);
        return PagedResponse.from(flags);
    }

    public List<Flag> getFlagsByEntity(String entityType, String entityId) {
        return flagRepository.findByEntityTypeAndEntityId(entityType, entityId);
    }

    public PagedResponse<Flag> getOpenFlags(Pageable pageable) {
        Page<Flag> flags = flagRepository.findByStatusOrderByCreatedAtDesc("OPEN", pageable);
        return PagedResponse.from(flags);
    }
}