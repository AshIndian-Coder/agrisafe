package com.agro.trace.testing.dto;

import com.agro.trace.packages.dto.PackageResponse;

import java.util.List;

/**
 * Everything a tester needs before measuring: the package, its parent lot,
 * the product (with its category, used to pick solid vs liquid properties)
 * and the FSSAI standard requirements for that product.
 */
public record PackageTestContextResponse(
        PackageResponse packageInfo,
        String lotId,
        String productName,
        String productCode,
        String category,
        String lotUnit,
        List<StandardRequirementResponse> requirements
) {}
