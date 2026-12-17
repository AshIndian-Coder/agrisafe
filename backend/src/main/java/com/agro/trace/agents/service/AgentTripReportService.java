package com.agro.trace.agents.service;

import com.agro.trace.agents.dto.TripSummaryResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Load report rendering: the nodal centre's downloadable record of one
 * collecting-agent load — accepted lots first, then the lots that same
 * agent rejected. Offered as PDF (print-ready letter) and CSV (opens in
 * Excel/Sheets).
 */
@Service
@RequiredArgsConstructor
public class AgentTripReportService {

    private static final DateTimeFormatter WHEN =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH)
                    .withZone(ZoneId.of("Asia/Kolkata"));

    private final AgentLoadService agentLoadService;

    public TripSummaryResponse summary(Long tripId) {
        return agentLoadService.getTripSummary(tripId);
    }

    // ── CSV ───────────────────────────────────────────────────

    public String renderCsv(TripSummaryResponse s) {
        StringBuilder sb = new StringBuilder();
        sb.append("AgriSafe collecting-agent load report\n");
        sb.append("Agent,").append(csv(s.agentName())).append('\n');
        sb.append("Nodal centre,").append(csv(s.nodalCenterId())).append('\n');
        sb.append("Vehicle capacity (kg),").append(csv(num(s.capacityKg()))).append('\n');
        sb.append("Load carried (kg),").append(csv(num(s.totalKg()))).append('\n');
        sb.append("Status,").append(csv(s.status())).append('\n');
        sb.append("Generated,").append(csv(WHEN.format(s.deliveredAt() != null ? s.deliveredAt() : java.time.Instant.now()))).append('\n');
        sb.append('\n');

        sb.append("ACCEPTED LOTS\n");
        sb.append("Lot ID,Farmer,Farm,Quantity,Unit,Quantity (kg),Date & time,Location,Status\n");
        for (var l : s.accepted()) {
            sb.append(csv(l.lotId())).append(',')
                    .append(csv(l.farmerName())).append(',')
                    .append(csv(l.farmName())).append(',')
                    .append(csv(num(l.quantity()))).append(',')
                    .append(csv(l.unit())).append(',')
                    .append(csv(num(l.quantityKg()))).append(',')
                    .append(csv(when(l))).append(',')
                    .append(csv(l.location())).append(',')
                    .append(csv(l.status())).append('\n');
        }
        sb.append('\n');
        sb.append("REJECTED LOTS\n");
        sb.append("Lot ID,Farmer,Farm,Quantity,Unit,Date & time,Location,Reason\n");
        for (var l : s.rejected()) {
            sb.append(csv(l.lotId())).append(',')
                    .append(csv(l.farmerName())).append(',')
                    .append(csv(l.farmName())).append(',')
                    .append(csv(num(l.quantity()))).append(',')
                    .append(csv(l.unit())).append(',')
                    .append(csv(when(l))).append(',')
                    .append(csv(l.location())).append(',')
                    .append(csv(l.reason())).append('\n');
        }
        return sb.toString();
    }

    // ── PDF (minimal, dependency-free) ────────────────────────

    public byte[] renderPdf(TripSummaryResponse s) {
        List<String> lines = new ArrayList<>();
        lines.add("AgriSafe - Collecting Agent Load Report");
        lines.add("");
        lines.add("Agent: " + nullSafe(s.agentName()));
        lines.add("Nodal centre: " + nullSafe(s.nodalCenterId()));
        lines.add("Vehicle capacity: " + num(s.capacityKg()) + " kg   Load carried: " + num(s.totalKg()) + " kg");
        lines.add("Load status: " + nullSafe(s.status())
                + "   Generated: " + WHEN.format(s.deliveredAt() != null ? s.deliveredAt() : java.time.Instant.now()));
        lines.add("");
        lines.add("ACCEPTED LOTS (" + s.accepted().size() + ")");
        lines.add("Lot ID | Farmer | Farm | Qty | Date & time | Location");
        for (var l : s.accepted()) {
            lines.addAll(List.of(wrap(nullSafe(l.lotId()) + " | " + nullSafe(l.farmerName()) + " | "
                    + nullSafe(l.farmName()) + " | " + num(l.quantity()) + " " + nullSafe(l.unit())
                    + " | " + when(l) + " | " + nullSafe(l.location())).split("\n")));
        }
        lines.add("");
        lines.add("REJECTED LOTS (" + s.rejected().size() + ")");
        lines.add("Lot ID | Farmer | Farm | Qty | Date & time | Location | Reason");
        for (var l : s.rejected()) {
            lines.addAll(List.of(wrap(nullSafe(l.lotId()) + " | " + nullSafe(l.farmerName()) + " | "
                    + nullSafe(l.farmName()) + " | " + num(l.quantity()) + " " + nullSafe(l.unit())
                    + " | " + when(l) + " | " + nullSafe(l.location())
                    + (l.reason() != null && !l.reason().isBlank() ? " | " + l.reason() : "")).split("\n")));
        }

        return com.agro.trace.common.report.SimplePdf.letter(lines);
    }

    // ── helpers ───────────────────────────────────────────────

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

    private String when(TripSummaryResponse.TripLotLine l) {
        return l.dateTime() == null ? "" : WHEN.format(l.dateTime());
    }

    private String nullSafe(String v) {
        return v == null ? "" : v;
    }
}
