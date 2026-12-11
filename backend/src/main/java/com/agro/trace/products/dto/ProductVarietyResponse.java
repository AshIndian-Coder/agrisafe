package com.agro.trace.products.dto;

/** Minimal variety payload: the crop's name and code, nothing internal. */
public record ProductVarietyResponse(
        Long id,
        String varietyCode,
        String varietyName
) {
}
