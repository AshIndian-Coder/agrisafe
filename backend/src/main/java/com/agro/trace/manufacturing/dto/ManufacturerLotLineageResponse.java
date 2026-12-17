package com.agro.trace.manufacturing.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Origin lineage of a manufacturer lot: every input lot/package merged into
 * it (e.g. 500 litres from each of 8 lots filling a 5000-litre machine),
 * with the farmer each input came from.
 */
public record ManufacturerLotLineageResponse(
        String manufacturerLotId,
        List<InputLineage> inputs
) {
    public record InputLineage(
            String inputId,
            String parentLotId,
            String farmerName,
            String farmerUuid,
            BigDecimal quantity,
            String unit,
            String originAddress
    ) {}
}
