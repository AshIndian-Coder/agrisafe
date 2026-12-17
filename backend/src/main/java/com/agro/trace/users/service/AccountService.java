package com.agro.trace.users.service;

import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.dto.ChangePinRequest;
import com.agro.trace.users.dto.ProfileResponse;
import com.agro.trace.users.dto.UpdateProfileRequest;
import com.agro.trace.users.repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Account settings for every role: basic profile (name, age, mobile) and
 * PIN change. Email and role are identity fields and stay read-only here.
 */
@Service
@RequiredArgsConstructor
public class AccountService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public ProfileResponse getProfile(String userUuid) {
        return ProfileResponse.from(requireUser(userUuid));
    }

    @Transactional
    public ProfileResponse updateProfile(String userUuid, UpdateProfileRequest request) {
        User user = requireUser(userUuid);
        user.setName(request.name().trim());
        user.setAge(request.age());
        String mobile = request.mobileNumber() != null ? request.mobileNumber().trim() : null;
        user.setMobileNumber(mobile != null && !mobile.isEmpty() ? mobile : null);
        userRepository.save(user);
        return ProfileResponse.from(user);
    }

    @Transactional
    public void changePin(String userUuid, ChangePinRequest request) {
        User user = requireUser(userUuid);
        if (user.isPinLocked()) {
            throw new BusinessException("ACCOUNT_LOCKED",
                    "Account is temporarily locked. Try again later.", 423);
        }
        if (!passwordEncoder.matches(request.currentPin(), user.getPinHash())) {
            throw new BusinessException("PIN_INVALID", "Current PIN is incorrect.", 401);
        }
        if (!request.newPin().matches("\\d{6}")) {
            throw new BusinessException("PIN_FORMAT", "PIN must be exactly 6 digits.", 400);
        }
        user.setPinHash(passwordEncoder.encode(request.newPin()));
        user.resetPinAttempts();
        userRepository.save(user);
    }

    private User requireUser(String userUuid) {
        return userRepository.findByUuid(userUuid)
                .orElseThrow(() -> new EntityNotFoundException("User", userUuid));
    }
}
