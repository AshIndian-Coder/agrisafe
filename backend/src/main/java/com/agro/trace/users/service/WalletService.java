package com.agro.trace.users.service;

import com.agro.trace.blockchain.BlockchainProperties;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.dto.WalletResponse;
import com.agro.trace.users.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.web3j.crypto.Hash;

import java.nio.charset.StandardCharsets;

/**
 * Manages the Polygon wallet linked to a participant.
 *
 * <p>A participant's wallet address is the on-chain counterparty for every
 * custody event they take part in. Without one, the relayer's address is used
 * and the participant is recorded in the event metadata instead — the anchor
 * still proves <em>when</em> and <em>what</em> happened, but not who owned it.
 *
 * <p>The backend never handles a private key: participants only publish a
 * public address.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WalletService {

    private final UserRepository userRepository;
    private final BlockchainProperties blockchainProperties;
    private final com.agro.trace.admin.service.SystemSettingsService systemSettings;

    /**
     * The wallet state of a participant.
     */
    @Transactional(readOnly = true)
    public WalletResponse getWallet(String userUuid) {
        User user = requireUser(userUuid);
        return toResponse(user);
    }

    /**
     * Links a wallet address to a participant.
     *
     * <p>The address is validated as an EIP-55 checksummed address when it
     * uses mixed case, which catches typos that a length check alone misses.
     */
    @Transactional
    public WalletResponse linkWallet(String userUuid, String walletAddress) {
        String trimmed = walletAddress == null ? "" : walletAddress.trim();
        validateChecksum(trimmed);

        User user = requireUser(userUuid);
        String normalised = normalise(trimmed);

        if (normalised.equalsIgnoreCase(user.getWalletAddress())) {
            return toResponse(user);
        }

        user.setWalletAddress(normalised);
        userRepository.save(user);

        log.info("Wallet linked for user {}: {}", userUuid, normalised);
        return toResponse(user);
    }

    /**
     * Removes the linked wallet — the participant falls back to the relayer
     * address on-chain.
     */
    @Transactional
    public WalletResponse unlinkWallet(String userUuid) {
        User user = requireUser(userUuid);
        user.setWalletAddress(null);
        userRepository.save(user);

        log.info("Wallet unlinked for user {}", userUuid);
        return toResponse(user);
    }

    private User requireUser(String userUuid) {
        return userRepository.findByUuid(userUuid)
                .orElseThrow(() -> new EntityNotFoundException("User", userUuid));
    }

    private WalletResponse toResponse(User user) {
        String address = user.getWalletAddress();
        boolean linked = address != null && !address.isBlank();
        return new WalletResponse(
                linked ? address : null,
                blockchainProperties.getTargetNetwork(),
                blockchainProperties.isEnabled() && systemSettings.isBlockchainAnchoringEnabled(),
                linked ? "WALLET" : "RELAYER_FALLBACK");
    }

    /** Lower-cases the hex part and re-adds the {@code 0x} prefix. */
    private String normalise(String walletAddress) {
        String trimmed = walletAddress.trim();
        if (trimmed.startsWith("0x") || trimmed.startsWith("0X")) {
            return "0x" + trimmed.substring(2).toLowerCase();
        }
        return "0x" + trimmed.toLowerCase();
    }

    /**
     * Validates the EIP-55 checksum of a mixed-case address.
     *
     * <p>Per EIP-55 an address written entirely in lower case (or entirely in
     * upper case) carries no checksum and is accepted as-is; a mixed-case
     * address must match its checksum exactly.
     */
    private void validateChecksum(String rawAddress) {
        String trimmed = rawAddress.trim();
        String hex = trimmed;
        if (hex.startsWith("0x") || hex.startsWith("0X")) {
            hex = hex.substring(2);
        }

        boolean hasLower = hex.chars().anyMatch(c -> c >= 'a' && c <= 'f');
        boolean hasUpper = hex.chars().anyMatch(c -> c >= 'A' && c <= 'F');
        if (!hasLower || !hasUpper) {
            // No checksum encoded — accept the lower-case form.
            return;
        }

        // The checksum is computed over the 40 lower-case hex characters,
        // without the 0x prefix, and compared against the address as written.
        // The comparison is CASE-SENSITIVE — that is the entire point of the
        // checksum: flipping one character's case must be rejected.
        String expected = toChecksumAddress(hex.toLowerCase()).substring(2);
        if (!expected.equals(hex)) {
            throw new BusinessException("INVALID_WALLET_ADDRESS",
                    "Wallet address failed the EIP-55 checksum — check for a typo");
        }
    }

    /** Computes the EIP-55 mixed-case representation of a lower-case address. */
    private String toChecksumAddress(String lowerCaseHex) {
        byte[] hash = Hash.sha3(lowerCaseHex.getBytes(StandardCharsets.UTF_8));
        StringBuilder out = new StringBuilder("0x");
        for (int i = 0; i < lowerCaseHex.length(); i++) {
            char c = lowerCaseHex.charAt(i);
            // Java bytes are signed — mask to unsigned before shifting, or the
            // high-bit nibble comes out wrong for roughly half the addresses.
            int byteValue = hash[i / 2] & 0xff;
            int nibble = (byteValue >> (i % 2 == 0 ? 4 : 0)) & 0x0f;
            out.append(nibble >= 8 ? Character.toUpperCase(c) : c);
        }
        return out.toString();
    }
}
