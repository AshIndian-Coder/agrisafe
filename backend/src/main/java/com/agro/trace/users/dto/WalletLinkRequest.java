package com.agro.trace.users.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request to link a Polygon (Amoy) wallet to the signed-in participant.
 *
 * <p>Only the address is ever sent — the backend never asks for, stores, or
 * transmits a private key.
 */
public record WalletLinkRequest(

        @NotBlank(message = "Wallet address is required")
        @Size(max = 42, message = "Wallet address must be at most 42 characters")
        @Pattern(regexp = "^0x[a-fA-F0-9]{40}$",
                message = "Wallet address must be a 0x-prefixed 40-character hex Ethereum address")
        String walletAddress
) {}
