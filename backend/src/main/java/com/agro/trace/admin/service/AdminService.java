package com.agro.trace.admin.service;

import com.agro.trace.admin.dto.AdminActivityResponse;
import com.agro.trace.admin.dto.AdminCreateUserRequest;
import com.agro.trace.admin.dto.AdminSettingsResponse;
import com.agro.trace.admin.dto.AdminUserResponse;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.traceability.repository.TraceEventRepository;
import com.agro.trace.users.domain.Role;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.domain.UserType;
import com.agro.trace.users.repository.RoleRepository;
import com.agro.trace.users.repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;

/**
 * The admin console: participants, the activity feed and the runtime
 * blockchain switch.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final SystemSettingsService settingsService;
    private final TraceEventRepository traceEventRepository;

    @Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    // ── Participants ───────────────────────────────────────────────────

    public List<AdminUserResponse> listUsers() {
        return userRepository.findAll().stream()
                .sorted(Comparator.comparing(User::getCreatedAt,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .map(this::toUserResponse)
                .toList();
    }

    @Transactional
    public AdminUserResponse createUser(AdminCreateUserRequest request) {
        String email = request.email() == null ? "" : request.email().trim().toLowerCase();
        if (!email.contains("@") || email.startsWith("@") || email.endsWith("@")) {
            throw new BusinessException("INVALID_EMAIL", "Enter a valid email address.", 400);
        }
        if (userRepository.existsByEmail(email)) {
            throw new BusinessException("DUPLICATE_EMAIL", "A participant with this email already exists.", 409);
        }
        String pin = request.pin() == null ? "" : request.pin().trim();
        if (!pin.matches("\\d{6}")) {
            throw new BusinessException("INVALID_PIN", "The PIN must be exactly 6 digits.", 400);
        }

        UserType type;
        try {
            type = UserType.valueOf(request.userType().trim().toUpperCase());
        } catch (Exception e) {
            throw new BusinessException("INVALID_USER_TYPE",
                    "Unknown role type: " + request.userType(), 400);
        }

        String roleName = roleNameFor(type);
        Role role = roleRepository.findByName(roleName)
                .orElseGet(() -> roleRepository.save(new Role(roleName, "Created by the admin console")));

        User user = new User();
        user.setEmail(email);
        user.setName(request.name() != null && !request.name().isBlank()
                ? request.name().trim() : email.split("@")[0]);
        user.setPinHash(passwordEncoder.encode(pin));
        user.setUserType(type);
        user.setIdentityReference(email);
        user.setRegistrationComplete(true);
        user.setEmailVerified(true);
        user.setMobileVerified(true);
        user.setBaseCenterId(blankToNull(request.baseCenterId()));
        user.setTerritory(blankToNull(request.territory()));
        user.getRoles().add(role);
        user = userRepository.save(user);

        log.info("Admin console created participant {} ({})", email, type);
        return toUserResponse(user);
    }

    @Transactional
    public AdminUserResponse setActive(String uuid, boolean active, String actorUuid) {
        User user = userRepository.findByUuid(uuid)
                .orElseThrow(() -> new EntityNotFoundException("User", uuid));
        if (uuid.equals(actorUuid)) {
            throw new BusinessException("SELF_CHANGE", "You cannot deactivate your own admin account.", 400);
        }
        user.setActive(active);
        if (!active) {
            // A removed participant must not keep a pending OTP or lockout.
            user.setOtpHash(null);
            user.setOtpExpiresAt(null);
            user.setPinLockedUntil(null);
            user.setPinAttempts(0);
        }
        user = userRepository.save(user);
        log.info("Admin console {} participant {}", active ? "reactivated" : "removed", user.getEmail());
        return toUserResponse(user);
    }

    // ── Activity ───────────────────────────────────────────────────────

    public Page<AdminActivityResponse> activity(int page, int size) {
        var pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100),
                Sort.by(Sort.Direction.DESC, "eventTimestamp"));
        var names = new java.util.HashMap<String, String>();
        return traceEventRepository.findAll(pageable).map(event -> {
            String actorName = event.getActorUuid() == null ? null
                    : names.computeIfAbsent(event.getActorUuid(), uuid ->
                            userRepository.findByUuid(uuid).map(User::getName).orElse(null));
            return new AdminActivityResponse(
                    event.getEventId(),
                    event.getAction() != null ? event.getAction().name() : null,
                    actorName,
                    event.getActorRole(),
                    event.getObjectType(),
                    event.getObjectId(),
                    event.getEventTimestamp(),
                    event.getLocationName(),
                    event.getLatitude(),
                    event.getLongitude());
        });
    }

    // ── Settings ───────────────────────────────────────────────────────

    public AdminSettingsResponse getSettings() {
        return new AdminSettingsResponse(
                settingsService.isBlockchainAnchoringEnabled(),
                settingsService.isChainWired(),
                settingsService.network(),
                mailEnabled);
    }

    @Transactional
    public AdminSettingsResponse setBlockchainAnchoring(boolean enabled, String actorUuid) {
        settingsService.setBlockchainAnchoringEnabled(enabled, actorUuid);
        log.info("Admin console set blockchain anchoring to {}", enabled);
        return getSettings();
    }

    // ── Helpers ────────────────────────────────────────────────────────

    private AdminUserResponse toUserResponse(User user) {
        return new AdminUserResponse(
                user.getUuid(),
                user.getName(),
                user.getEmail(),
                user.getUserType() != null ? user.getUserType().name() : null,
                user.getRoles().stream().map(Role::getName).sorted().toList(),
                user.isActive(),
                user.getBaseCenterId(),
                user.getTerritory(),
                user.getCreatedAt(),
                user.getLastLoginAt());
    }

    private String roleNameFor(UserType type) {
        return switch (type) {
            case FARMER -> "ROLE_FARMER";
            case COLLECTING_AGENT -> "ROLE_COLLECTING_AGENT";
            case TESTING_AGENT -> "ROLE_TESTING_AGENT";
            case NODAL_CENTER_AGENT -> "ROLE_NODAL_CENTER_AGENT";
            case SUPPLIER -> "ROLE_SUPPLIER";
            case MANUFACTURER_EMPLOYEE -> "ROLE_MANUFACTURER_EMPLOYEE";
            case DISTRIBUTOR_EMPLOYEE -> "ROLE_DISTRIBUTOR_EMPLOYEE";
            case RETAILER -> "ROLE_RETAILER";
            case GOVERNMENT_EMPLOYEE -> "ROLE_GOVERNMENT_EMPLOYEE";
            case GOVERNMENT_INVESTIGATOR -> "ROLE_GOVERNMENT_INVESTIGATOR";
            case SYSTEM_ADMIN -> "ROLE_SYSTEM_ADMIN";
        };
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
