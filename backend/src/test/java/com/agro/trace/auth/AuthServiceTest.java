package com.agro.trace.auth;

import com.agro.trace.auth.domain.EmailOtp;
import com.agro.trace.auth.dto.LoginRequest;
import com.agro.trace.auth.dto.SignupRequest;
import com.agro.trace.auth.repository.EmailOtpRepository;
import com.agro.trace.auth.service.AuthService;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.DuplicateResourceException;
import com.agro.trace.users.domain.Role;
import com.agro.trace.users.repository.RoleRepository;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Covers the current email + PIN authentication flow:
 *   signup  -> POST /auth/signup   { email, name, userType, pin }
 *   login   -> POST /auth/login    { email, pin }
 *
 * The old aadhaar-reference based {@code registerFarmer} flow was replaced by
 * the email OTP + PIN flow; these tests track the live service contract.
 */
@SpringBootTest(properties = "app.demo.seed=false")
@ActiveProfiles("test")
@Transactional
class AuthServiceTest {

    private static final String EMAIL = "farmer.test@agrisafe.local";
    private static final String PIN = "123456";

    @Autowired
    private AuthService authService;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private EmailOtpRepository emailOtpRepository;

    @BeforeEach
    void setUp() {
        // The test profile uses create-drop + no Flyway, so seed the role the
        // signup flow expects to find.
        if (!roleRepository.existsByName("ROLE_FARMER")) {
            roleRepository.save(new Role("ROLE_FARMER", "Farmer"));
        }
        // Signup now requires a verified, unexpired SIGNUP OTP for the email
        // (enforced server-side). Seed one per test; @Transactional rolls it
        // back after each signup consumes it.
        emailOtpRepository.save(EmailOtp.builder()
                .email(EMAIL)
                .otpCode("123456")
                .createdAt(java.time.Instant.now())
                .expiresAt(java.time.Instant.now().plus(5, java.time.temporal.ChronoUnit.MINUTES))
                .verified(true)
                .attemptCount(0)
                .purpose("SIGNUP")
                .build());
    }

    private SignupRequest signupRequest(String userType) {
        return new SignupRequest(EMAIL, "Test Farmer", userType, PIN);
    }

    @Test
    void testFarmerRegistration() {
        var response = assertDoesNotThrow(() -> authService.signup(signupRequest("FARMER")));

        assertNotNull(response);
        assertNotNull(response.accessToken());
        assertNotNull(response.refreshToken());
        assertNotNull(response.userUuid());
        assertEquals("FARMER", response.userType());
        assertEquals("ROLE_FARMER", response.role());
        assertEquals("Test Farmer", response.userName());
    }

    @Test
    void testDuplicateRegistration() {
        authService.signup(signupRequest("FARMER"));

        assertThrows(DuplicateResourceException.class, () -> authService.signup(signupRequest("FARMER")));
    }

    @Test
    void testLoginSuccess() {
        authService.signup(signupRequest("FARMER"));

        var response = assertDoesNotThrow(() -> authService.login(new LoginRequest(EMAIL, PIN)));

        assertNotNull(response);
        assertNotNull(response.accessToken());
        assertNotNull(response.refreshToken());
        assertEquals("FARMER", response.userType());
        assertEquals("ROLE_FARMER", response.role());
    }

    @Test
    void testLoginWithWrongPin() {
        authService.signup(signupRequest("FARMER"));

        assertThrows(BusinessException.class, () -> authService.login(new LoginRequest(EMAIL, "000000")));
    }

    @Test
    void testLoginForUnknownEmail() {
        assertThrows(
                com.agro.trace.common.exception.UnauthorizedException.class,
                () -> authService.login(new LoginRequest("nobody@agrisafe.local", PIN))
        );
    }

    @Test
    void testSignupRejectsUnsupportedUserType() {
        // The backend signup service only accepts the roles it can map to a
        // persisted role row — NODAL_CENTER_AGENT is deliberately unsupported.
        assertThrows(BusinessException.class, () -> authService.signup(signupRequest("NODAL_CENTER_AGENT")));
    }

    @Test
    void testEmailExists() {
        assertFalse(authService.emailExists(EMAIL));
        authService.signup(signupRequest("FARMER"));
        assertTrue(authService.emailExists(EMAIL));
    }
}
