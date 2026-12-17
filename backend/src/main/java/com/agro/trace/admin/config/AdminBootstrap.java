package com.agro.trace.admin.config;

import com.agro.trace.users.domain.Role;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.domain.UserType;
import com.agro.trace.users.repository.RoleRepository;
import com.agro.trace.users.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates the admin console account once, from ADMIN_EMAIL / ADMIN_PIN.
 * Silent when either is unset; never resets an existing account's PIN.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AdminBootstrap {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.email:}")
    private String adminEmail;

    @Value("${app.admin.pin:}")
    private String adminPin;

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void ensureAdmin() {
        if (adminEmail == null || adminEmail.isBlank() || adminPin == null || adminPin.isBlank()) {
            return;
        }
        String email = adminEmail.trim().toLowerCase();
        if (userRepository.findByEmail(email).isPresent()) {
            return;
        }
        Role role = roleRepository.findByName("ROLE_SYSTEM_ADMIN")
                .orElseGet(() -> roleRepository.save(
                        new Role("ROLE_SYSTEM_ADMIN", "System administrator")));

        User admin = new User();
        admin.setEmail(email);
        admin.setName("System Admin");
        admin.setPinHash(passwordEncoder.encode(adminPin.trim()));
        admin.setUserType(UserType.SYSTEM_ADMIN);
        admin.setIdentityReference(email);
        admin.setRegistrationComplete(true);
        admin.setEmailVerified(true);
        admin.setMobileVerified(true);
        admin.getRoles().add(role);
        userRepository.save(admin);
        log.info("Admin console account created: {}", email);
    }
}
