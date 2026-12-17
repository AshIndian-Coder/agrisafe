package com.agro.trace.consumer.dto;

import java.time.Instant;

/**
 * A quality measurement as a customer may see it: the parameter, the reading,
 * the FSSAI limit and the verdict. No tester identity, no internal references.
 */
public record PublicTestResponse(
        String standardName,
        String measuredValue,
        String unit,
        String result,
        String minThreshold,
        String maxThreshold,
        boolean mandatory,
        Instant testedAt
) {}
