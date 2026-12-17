package com.agro.trace.admin.dto;

/** A participant the admin console adds: gmail, role type, 6-digit PIN. */
public record AdminCreateUserRequest(
        String email,
        String name,
        String userType,
        String pin,
        String baseCenterId,
        String territory
) {}
