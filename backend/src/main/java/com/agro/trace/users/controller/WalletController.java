package com.agro.trace.users.controller;

import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.users.dto.WalletLinkRequest;
import com.agro.trace.users.dto.WalletResponse;
import com.agro.trace.users.service.WalletService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Wallet linking for the signed-in participant.
 *
 * <p>Every participant in the supply chain can publish the public address of
 * their Polygon wallet. That address becomes the on-chain counterparty for
 * every custody event they are part of, so the chain record names a real
 * participant instead of the relayer.
 *
 * <p>Private keys are never accepted by this API.
 */
@RestController
@RequestMapping("/users/wallet")
@RequiredArgsConstructor
public class WalletController {

    private final WalletService walletService;

    /**
     * The participant's current wallet state.
     */
    @GetMapping
    public ResponseEntity<ApiResponse<WalletResponse>> getWallet(Authentication authentication) {
        var response = walletService.getWallet(authentication.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /**
     * Links (or replaces) the participant's Polygon wallet.
     */
    @PutMapping
    public ResponseEntity<ApiResponse<WalletResponse>> linkWallet(
            @Valid @RequestBody WalletLinkRequest request,
            Authentication authentication) {
        var response = walletService.linkWallet(authentication.getName(), request.walletAddress());
        return ResponseEntity.ok(ApiResponse.success(response, "Wallet linked"));
    }

    /**
     * Unlinks the participant's wallet.
     */
    @DeleteMapping
    public ResponseEntity<ApiResponse<WalletResponse>> unlinkWallet(Authentication authentication) {
        var response = walletService.unlinkWallet(authentication.getName());
        return ResponseEntity.ok(ApiResponse.success(response, "Wallet unlinked"));
    }
}
