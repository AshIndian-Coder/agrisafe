package com.agro.trace.admin.controller;

import com.agro.trace.admin.dto.AdminActivityResponse;
import com.agro.trace.admin.dto.AdminCreateUserRequest;
import com.agro.trace.admin.dto.AdminSettingsResponse;
import com.agro.trace.admin.dto.AdminUserResponse;
import com.agro.trace.admin.service.AdminService;
import com.agro.trace.common.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Admin console. Every endpoint requires ROLE_SYSTEM_ADMIN (see SecurityConfig).
 */
@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    public record BlockchainToggle(boolean enabled) {}

    @GetMapping("/users")
    public ResponseEntity<ApiResponse<List<AdminUserResponse>>> listUsers() {
        return ResponseEntity.ok(ApiResponse.success(adminService.listUsers()));
    }

    @PostMapping("/users")
    public ResponseEntity<ApiResponse<AdminUserResponse>> createUser(
            @RequestBody AdminCreateUserRequest request) {
        return ResponseEntity.ok(ApiResponse.success(adminService.createUser(request)));
    }

    @PostMapping("/users/{uuid}/deactivate")
    public ResponseEntity<ApiResponse<AdminUserResponse>> deactivate(
            @PathVariable String uuid, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.success(
                adminService.setActive(uuid, false, auth.getName())));
    }

    @PostMapping("/users/{uuid}/activate")
    public ResponseEntity<ApiResponse<AdminUserResponse>> activate(
            @PathVariable String uuid, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.success(
                adminService.setActive(uuid, true, auth.getName())));
    }

    @GetMapping("/activity")
    public ResponseEntity<ApiResponse<Page<AdminActivityResponse>>> activity(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        return ResponseEntity.ok(ApiResponse.success(adminService.activity(page, size)));
    }

    @GetMapping("/settings")
    public ResponseEntity<ApiResponse<AdminSettingsResponse>> settings() {
        return ResponseEntity.ok(ApiResponse.success(adminService.getSettings()));
    }

    @PutMapping("/settings/blockchain")
    public ResponseEntity<ApiResponse<AdminSettingsResponse>> setBlockchain(
            @RequestBody BlockchainToggle toggle, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.success(
                adminService.setBlockchainAnchoring(toggle.enabled(), auth.getName())));
    }
}
