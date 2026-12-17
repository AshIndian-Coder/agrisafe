package com.agro.trace.admin.dto;

import java.time.Instant;
import java.util.List;

public record AdminUserResponse(
        String uuid,
        String name,
        String email,
        String userType,
        List<String> roles,
        boolean active,
        String baseCenterId,
        String territory,
        Instant createdAt,
        Instant lastLoginAt
) {}
