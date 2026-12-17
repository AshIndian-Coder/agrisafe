package com.agro.trace.bundles.service;

import com.agro.trace.bundles.domain.Bundle;
import com.agro.trace.bundles.repository.BundleRepository;
import com.agro.trace.common.report.SimplePdf;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Downloadable bundle manifests: what a distribution centre holds, and what
 * a retailer has accepted. Offered as PDF (print-ready) and CSV (Excel).
 */
@Service
@RequiredArgsConstructor
public class BundleReportService {

    private static final DateTimeFormatter WHEN =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH)
                    .withZone(ZoneId.of("Asia/Kolkata"));

    private final BundleRepository bundleRepository;

    public record Line(
            String bundleId,
            String batchId,
            String type,
            String quantity,
            String status,
            boolean verified,
            boolean retailerReceived,
            Instant receivedAt
    ) {}

    /** Bundles currently in the distribution centre's custody. */
    public List<Line> distributorLoad(String distributorUuid) {
        return bundleRepository.findByCurrentCustodianUuid(distributorUuid).stream()
                .map(this::toLine)
                .toList();
    }

    /** Bundles this retailer has scanned in and accepted. */
    public List<Line> retailerAccepted(String retailerUuid) {
        return bundleRepository.findByRetailerUuid(retailerUuid).stream()
                .filter(Bundle::isRetailerReceived)
                .map(this::toLine)
                .toList();
    }

    // ── CSV (Excel-compatible) ───────────────────────────────

    public String renderCsv(String title, List<Line> lines) {
        StringBuilder sb = new StringBuilder();
        sb.append(title).append('\n');
        sb.append("Bundles,").append(lines.size()).append('\n');
        sb.append("Generated,").append(csv(WHEN.format(Instant.now()))).append('\n');
        sb.append('\n');
        sb.append("Bundle ID,Production batch,Type,Quantity,Status,Distributor verified,Retailer received,Received\n");
        for (var l : lines) {
            sb.append(csv(l.bundleId())).append(',')
                    .append(csv(l.batchId())).append(',')
                    .append(csv(l.type())).append(',')
                    .append(csv(l.quantity())).append(',')
                    .append(csv(l.status())).append(',')
                    .append(l.verified() ? "YES" : "NO").append(',')
                    .append(l.retailerReceived() ? "YES" : "NO").append(',')
                    .append(csv(l.receivedAt() != null ? WHEN.format(l.receivedAt()) : "")).append('\n');
        }
        return sb.toString();
    }

    // ── PDF ─────────────────────────────────────────────────

    public byte[] renderPdf(String title, List<Line> lines) {
        List<String> out = new ArrayList<>();
        out.add(title);
        out.add("");
        out.add("Bundles: " + lines.size());
        out.add("Generated: " + WHEN.format(Instant.now()));
        out.add("");
        out.add("BUNDLES (" + lines.size() + ")");
        out.add("Bundle ID | Batch | Type | Qty | Status | Verified | Retail | Received");
        for (var l : lines) {
            out.addAll(List.of(wrap(
                    nullSafe(l.bundleId()) + " | " + nullSafe(l.batchId()) + " | " + nullSafe(l.type())
                            + " | " + nullSafe(l.quantity()) + " | " + nullSafe(l.status())
                            + " | " + (l.verified() ? "YES" : "NO")
                            + " | " + (l.retailerReceived() ? "YES" : "NO")
                            + " | " + (l.receivedAt() != null ? WHEN.format(l.receivedAt()) : "")).split("\n")));
        }
        return SimplePdf.letter(out);
    }

    private Line toLine(Bundle b) {
        return new Line(
                b.getBundleId(),
                b.getManufacturerLotId(),
                b.getBundleType(),
                num(b.getQuantity()) + (b.getUnit() != null ? " " + b.getUnit() : ""),
                b.getStatus() != null ? b.getStatus().name() : "",
                b.isDistributorVerified(),
                b.isRetailerReceived(),
                b.getRetailerReceivedAt() != null ? b.getRetailerReceivedAt() : b.getCreatedAt());
    }

    private String wrap(String s) {
        List<String> out = new ArrayList<>();
        String rest = s;
        while (rest.length() > 95) {
            int cut = rest.lastIndexOf(' ', 95);
            if (cut < 40) cut = 95;
            out.add(rest.substring(0, cut));
            rest = "  " + rest.substring(cut).trim();
        }
        out.add(rest);
        return String.join("\n", out);
    }

    private String csv(String v) {
        if (v == null) return "";
        return "\"" + v.replace("\"", "\"\"") + "\"";
    }

    private String num(BigDecimal v) {
        return v == null ? "" : v.stripTrailingZeros().toPlainString();
    }

    private String nullSafe(String v) {
        return v == null ? "" : v;
    }
}
