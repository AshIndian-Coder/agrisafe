package com.agro.trace.admin.service;

import com.agro.trace.admin.domain.SystemSetting;
import com.agro.trace.admin.repository.SystemSettingRepository;
import com.agro.trace.blockchain.BlockchainProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Runtime settings the admin console controls. The blockchain switch takes
 * effect immediately for new anchors; whether the server has chain wiring at
 * all is a startup property and is reported honestly, never assumed.
 */
@Service
@RequiredArgsConstructor
public class SystemSettingsService {

    public static final String BLOCKCHAIN_ANCHORING = "blockchain.anchoring.enabled";

    private final SystemSettingRepository repository;
    private final BlockchainProperties blockchainProperties;

    /** Runtime switch, defaulting to the startup configuration. */
    public boolean isBlockchainAnchoringEnabled() {
        return repository.findBySettingKey(BLOCKCHAIN_ANCHORING)
                .map(s -> Boolean.parseBoolean(s.getSettingValue()))
                .orElseGet(blockchainProperties::isEnabled);
    }

    /** Whether this server was started with real chain credentials. */
    public boolean isChainWired() {
        return blockchainProperties.isEnabled();
    }

    public String network() {
        return blockchainProperties.getTargetNetwork();
    }

    @Transactional
    public boolean setBlockchainAnchoringEnabled(boolean enabled, String actorUuid) {
        SystemSetting setting = repository.findBySettingKey(BLOCKCHAIN_ANCHORING)
                .orElseGet(() -> {
                    SystemSetting fresh = new SystemSetting();
                    fresh.setSettingKey(BLOCKCHAIN_ANCHORING);
                    fresh.setDescription(
                            "Anchor custody events on the blockchain. Off = database + email verification only.");
                    return fresh;
                });
        setting.setSettingValue(String.valueOf(enabled));
        setting.setUpdatedBy(actorUuid);
        repository.save(setting);
        return enabled;
    }
}
