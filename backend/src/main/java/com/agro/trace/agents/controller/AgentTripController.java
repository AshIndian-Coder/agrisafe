package com.agro.trace.agents.controller;

import com.agro.trace.agents.dto.IssuedTripOtpResponse;
import com.agro.trace.agents.dto.TripSummaryResponse;
import com.agro.trace.agents.service.AgentLoadService;
import com.agro.trace.agents.service.AgentTripReportService;
import com.agro.trace.common.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/**
 * Collecting-agent load trips: one unified OTP per vehicle load instead
 * of one OTP per lot, plus the nodal centre's load report (PDF/CSV).
 */
@RestController
@RequestMapping("/agents/trips")
@RequiredArgsConstructor
public class AgentTripController {

    private final AgentLoadService agentLoadService;
    private final AgentTripReportService reportService;

    /** The agent's current load (its open trip), or null when idle. */
    @GetMapping("/current")
    public ResponseEntity<ApiResponse<TripSummaryResponse>> currentTrip(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(
                agentLoadService.currentTripSummary(authentication.getName())));
    }

    /** Loads still being carried — the nodal centre's incoming desk. */
    @GetMapping("/incoming")
    public ResponseEntity<ApiResponse<List<TripSummaryResponse>>> incomingLoads() {
        return ResponseEntity.ok(ApiResponse.success(agentLoadService.incomingLoads()));
    }

    @GetMapping("/{tripId}")
    public ResponseEntity<ApiResponse<TripSummaryResponse>> getTrip(@PathVariable Long tripId) {
        return ResponseEntity.ok(ApiResponse.success(agentLoadService.getTripSummary(tripId)));
    }

    /** Issue the single OTP covering the agent's whole current load. */
    @PostMapping("/current/issue-otp")
    public ResponseEntity<ApiResponse<IssuedTripOtpResponse>> issueOtp(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(
                agentLoadService.issueOtp(authentication.getName())));
    }

    /** Nodal centre verifies the unified load OTP (once, for every lot). */
    @PostMapping("/{tripId}/verify-otp")
    public ResponseEntity<ApiResponse<TripSummaryResponse>> verifyOtp(
            @PathVariable Long tripId,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(
                agentLoadService.verifyOtp(authentication.getName(), tripId, body.get("otp"))));
    }

    /** Load report as PDF: accepted lots, then rejected lots. */
    @GetMapping("/{tripId}/report.pdf")
    public ResponseEntity<byte[]> reportPdf(@PathVariable Long tripId) {
        TripSummaryResponse summary = reportService.summary(tripId);
        byte[] pdf = reportService.renderPdf(summary);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"agrisafe-load-" + tripId + ".pdf\"")
                .body(pdf);
    }

    /** Load report as CSV (opens directly in Excel / Google Sheets). */
    @GetMapping("/{tripId}/report.csv")
    public ResponseEntity<byte[]> reportCsv(@PathVariable Long tripId) {
        String csv = reportService.renderCsv(reportService.summary(tripId));
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"agrisafe-load-" + tripId + ".csv\"")
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
