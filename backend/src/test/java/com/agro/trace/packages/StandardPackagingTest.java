package com.agro.trace.packages;

import com.agro.trace.packages.service.StandardPackaging;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StandardPackagingTest {

    @Test
    void thousandKgBecomesTenHundredKgSacks() {
        List<BigDecimal> plan = StandardPackaging.breakdown(new BigDecimal("1000"), "Kg");
        assertEquals(10, plan.size());
        assertTrue(plan.stream().allMatch(q -> q.compareTo(new BigDecimal("100")) == 0));
    }

    @Test
    void remainderGetsItsOwnPack() {
        List<BigDecimal> plan = StandardPackaging.breakdown(new BigDecimal("1050"), "Kg");
        assertEquals(11, plan.size());
        assertEquals(0, plan.get(10).compareTo(new BigDecimal("50")));
    }

    @Test
    void liquidsUseDrumSizes() {
        List<BigDecimal> plan = StandardPackaging.breakdown(new BigDecimal("250"), "Litre");
        assertEquals(0, plan.get(0).compareTo(new BigDecimal("200")));
        assertEquals(0, plan.get(1).compareTo(new BigDecimal("50")));
    }

    @Test
    void fractionalTailIsKeptAndNothingIsLost() {
        List<BigDecimal> plan = StandardPackaging.breakdown(new BigDecimal("10.5"), "Kg");
        assertEquals(0, plan.get(plan.size() - 1).compareTo(new BigDecimal("0.5")));
        BigDecimal sum = plan.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        assertEquals(0, sum.compareTo(new BigDecimal("10.5")));
    }

    @Test
    void zeroProducesNoPackages() {
        assertTrue(StandardPackaging.breakdown(BigDecimal.ZERO, "Kg").isEmpty());
    }
}
