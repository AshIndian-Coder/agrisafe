package com.agro.trace.users.dto;

/**
 * The signed-in participant's on-chain identity.
 *
 * @param walletAddress   the linked Polygon address, or {@code null}
 * @param network         the network the address will be used on
 * @param blockchainEnabled whether on-chain anchoring is active server-side
 * @param counterpartyMode how this participant is represented on-chain:
 *                         {@code WALLET} when a wallet is linked, otherwise
 *                         {@code RELAYER_FALLBACK} — the relayer's address is
 *                         used and the participant is recorded in the event
 *                         metadata instead
 */
public record WalletResponse(
        String walletAddress,
        String network,
        boolean blockchainEnabled,
        String counterpartyMode
) {}
