package com.agro.trace.packages.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Package sizes for a split. When {@code quantities} is empty the backend
 * derives the standard sack/can breakdown from the lot's quantity and unit.
 */
public record PackageSplitRequest(
        List<BigDecimal> quantities,

        String packageType,

        String notes
) {}