package com.agro.trace.packages.service;

import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.packages.domain.Package;

/**
 * A package may only move on once the testing bench has produced a PASS
 * verdict. Receipt at a nodal centre puts it in the queue; this guard stops it
 * from being collected, relayed or accepted at a plant before it is tested.
 */
public final class PackageTestingGuard {

    private PackageTestingGuard() {
    }

    public static void requirePassed(Package pkg) {
        String status = pkg.getTestingStatus();
        if ("PASSED".equals(status)) {
            return;
        }
        throw new BusinessException(
                "TEST_NOT_PASSED",
                "Package " + pkg.getPackageId() + " has not passed quality testing (current: "
                        + (status == null ? "NOT_TESTED" : status)
                        + "). The testing bench must record a PASS before it can move.",
                400);
    }
}
