package com.agro.trace.admin.dto;

/**
 * @param blockchainAnchoringEnabled the runtime policy switch
 * @param chainWired whether this server was started with real chain wiring;
 *                   when false, switching anchoring on cannot produce a real
 *                   on-chain transaction
 * @param network the configured target network
 * @param mailEnabled whether OTP email delivery is enabled
 */
public record AdminSettingsResponse(
        boolean blockchainAnchoringEnabled,
        boolean chainWired,
        String network,
        boolean mailEnabled
) {}
