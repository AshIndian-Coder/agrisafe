package com.agro.trace.users.dto;

import com.agro.trace.users.domain.User;

public record ProfileResponse(
        String uuid,
        String name,
        String email,
        String mobileNumber,
        Integer age,
        String userType,
        Long organizationId,
        String walletAddress
) {
    public static ProfileResponse from(User user) {
        return new ProfileResponse(
                user.getUuid(),
                user.getName(),
                user.getEmail(),
                user.getMobileNumber(),
                user.getAge(),
                user.getUserType() != null ? user.getUserType().name() : null,
                user.getOrganizationId(),
                user.getWalletAddress());
    }
}
