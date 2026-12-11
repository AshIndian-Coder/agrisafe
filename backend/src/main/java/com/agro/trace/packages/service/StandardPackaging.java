package com.agro.trace.packages.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * Turns a bulk lot into the sack/can sizes the trade actually uses.
 *
 * <p>Weights are packed in 100/50/20/10/5/1 kg sacks, liquids in
 * 200/50/20/5/1 litre drums and cans. The remainder of a non-round quantity
 * becomes one final package so no produce is lost.
 */
public final class StandardPackaging {

    private static final int MAX_PACKAGES = 200;

    private static final BigDecimal[] WEIGHT_SIZES = {
            new BigDecimal("100"), new BigDecimal("50"), new BigDecimal("20"),
            new BigDecimal("10"), new BigDecimal("5"), new BigDecimal("1"),
    };

    private static final BigDecimal[] VOLUME_SIZES = {
            new BigDecimal("200"), new BigDecimal("50"), new BigDecimal("20"),
            new BigDecimal("5"), new BigDecimal("1"),
    };

    private StandardPackaging() {
    }

    public static List<BigDecimal> breakdown(BigDecimal total, String unit) {
        List<BigDecimal> packages = new ArrayList<>();
        if (total == null || total.compareTo(BigDecimal.ZERO) <= 0) {
            return packages;
        }

        BigDecimal remaining = total;
        for (BigDecimal size : isLiquid(unit) ? VOLUME_SIZES : WEIGHT_SIZES) {
            while (remaining.compareTo(size) >= 0 && packages.size() < MAX_PACKAGES) {
                packages.add(size);
                remaining = remaining.subtract(size);
            }
        }

        BigDecimal tail = remaining.setScale(3, RoundingMode.DOWN);
        if (tail.compareTo(BigDecimal.ZERO) > 0 && packages.size() < MAX_PACKAGES) {
            packages.add(tail);
        }
        return packages;
    }

    public static boolean isLiquid(String unit) {
        if (unit == null) {
            return false;
        }
        String u = unit.trim().toLowerCase();
        return u.equals("l") || u.startsWith("lit") || u.startsWith("ml") || u.contains("litre") || u.contains("liter");
    }
}
