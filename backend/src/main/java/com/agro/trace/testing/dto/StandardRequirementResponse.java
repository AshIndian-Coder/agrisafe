package com.agro.trace.testing.dto;

import java.math.BigDecimal;

public record StandardRequirementResponse(
        Long id,
        String testCode,
        String testName,
        String parameter,
        String unit,
        BigDecimal minimumValue,
        BigDecimal maximumValue,
        boolean mandatory,
        String testMethodReference,
        String notes
) {}
