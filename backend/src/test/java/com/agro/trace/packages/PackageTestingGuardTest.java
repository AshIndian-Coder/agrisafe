package com.agro.trace.packages;

import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.packages.domain.Package;
import com.agro.trace.packages.service.PackageTestingGuard;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * Untested goods must never leave the nodal centre: this is the guard the
 * collection, relay and plant-receipt paths all call.
 */
class PackageTestingGuardTest {

    private Package pkg(String testingStatus) {
        Package p = new Package();
        p.setPackageId("PKG-TEST01");
        p.setTestingStatus(testingStatus);
        return p;
    }

    @Test
    void passedPackageMayMove() {
        assertDoesNotThrow(() -> PackageTestingGuard.requirePassed(pkg("PASSED")));
    }

    @Test
    void untestedPackageIsBlocked() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> PackageTestingGuard.requirePassed(pkg("NOT_TESTED")));
        assertEquals("TEST_NOT_PASSED", ex.getErrorCode());
    }

    @Test
    void failedPackageIsBlocked() {
        assertThrows(BusinessException.class,
                () -> PackageTestingGuard.requirePassed(pkg("FAILED")));
    }

    @Test
    void onHoldPackageIsBlocked() {
        assertThrows(BusinessException.class,
                () -> PackageTestingGuard.requirePassed(pkg("ON_HOLD")));
    }

    @Test
    void nullStatusIsBlocked() {
        assertThrows(BusinessException.class,
                () -> PackageTestingGuard.requirePassed(pkg(null)));
    }
}
