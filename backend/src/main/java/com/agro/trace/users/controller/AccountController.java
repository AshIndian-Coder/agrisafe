package com.agro.trace.users.controller;

import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.users.dto.ChangePinRequest;
import com.agro.trace.users.dto.ProfileResponse;
import com.agro.trace.users.dto.UpdateProfileRequest;
import com.agro.trace.users.service.AccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * Account settings — available to every signed-in role.
 */
@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;

    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<ProfileResponse>> getProfile(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(accountService.getProfile(authentication.getName())));
    }

    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<ProfileResponse>> updateProfile(
            @Valid @RequestBody UpdateProfileRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(
                accountService.updateProfile(authentication.getName(), request)));
    }

    @PostMapping("/change-pin")
    public ResponseEntity<ApiResponse<Void>> changePin(
            @Valid @RequestBody ChangePinRequest request,
            Authentication authentication) {
        accountService.changePin(authentication.getName(), request);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
