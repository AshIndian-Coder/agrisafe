package com.agro.trace.manufacturing.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.util.List;

public record ManufacturerLotCreateRequest(
        @NotNull(message = "Product ID is required")
        Long productId,

        @NotEmpty(message = "At least one input lot/package is required")
        List<String> inputLotIds,

        /**
         * How much of each input this batch actually consumes, keyed by input
         * id. A missing entry means the whole input. A partially used package
         * is split: the unused remainder keeps its own fresh QR and stays at
         * the plant for a later batch. Raw lots cannot be split this way.
         */
        java.util.Map<String, BigDecimal> inputQuantities,

        @NotNull(message = "Production quantity is required")
        @Positive(message = "Quantity must be positive")
        BigDecimal productionQuantity,

        String unit,

        String facilityName,

        String notes
) {}