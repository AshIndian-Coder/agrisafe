package com.agro.trace.retail.controller;

import com.agro.trace.bundles.dto.BundleResponse;
import com.agro.trace.bundles.service.BundleService;
import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.complaints.dto.ComplaintRequest;
import com.agro.trace.complaints.dto.ComplaintResponse;
import com.agro.trace.complaints.service.ComplaintService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/retailers")
@RequiredArgsConstructor
public class RetailerController {

    private final com.agro.trace.testing.service.TestingService testingService;
    private final BundleService bundleService;
    private final ComplaintService complaintService;
    private final com.agro.trace.bundles.service.BundleLoadService bundleLoadService;
    private final com.agro.trace.bundles.service.BundleReportService bundleReportService;

    @GetMapping("/bundles")
    public ResponseEntity<ApiResponse<List<BundleResponse>>> getBundles(Authentication auth) {
        var response = bundleService.getRetailerDesk(auth.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/bundles/{bundleId}/receive")
    public ResponseEntity<ApiResponse<BundleResponse>> receiveBundle(
            @PathVariable String bundleId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleService.retailerReceive(bundleId, authentication.getName(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                qrId, locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/bundles/{bundleId}")
    public ResponseEntity<ApiResponse<BundleResponse>> getBundle(@PathVariable String bundleId) {
        var response = bundleService.getBundle(bundleId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/complaints")
    public ResponseEntity<ApiResponse<ComplaintResponse>> registerComplaint(
            @Valid @RequestBody ComplaintRequest request,
            Authentication authentication) {
        var response = complaintService.registerComplaint(request, authentication.getName(), "RETAILER");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(response));
    }

    @GetMapping("/complaints")
    public ResponseEntity<?> getComplaints(Authentication auth) {
        var response = complaintService.getComplainantComplaints(auth.getName(),
                org.springframework.data.domain.PageRequest.of(0, 100));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/test")
    public ResponseEntity<ApiResponse<com.agro.trace.testing.dto.TestResultResponse>> submitTest(
            @Valid @RequestBody com.agro.trace.testing.dto.TestSubmitRequest request,
            Authentication authentication) {
        var response = testingService.submitTest(request, authentication.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/tests/{packageId}")
    public ResponseEntity<ApiResponse<java.util.List<com.agro.trace.testing.dto.TestResultResponse>>> getTestHistory(
            @PathVariable String packageId) {
        var response = testingService.getTestHistory(packageId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    // ── Bundle loads ────────────────────────────────────────────────

    /** Loads this retailer is receiving or has accepted. */
    @GetMapping("/loads")
    public ResponseEntity<ApiResponse<List<com.agro.trace.bundles.dto.BundleLoadResponse>>> getLoads(
            Authentication auth) {
        return ResponseEntity.ok(ApiResponse.success(bundleLoadService.getLoads(auth.getName())));
    }

    @GetMapping("/loads/{loadId}")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleLoadResponse>> getLoad(
            @PathVariable String loadId) {
        return ResponseEntity.ok(ApiResponse.success(bundleLoadService.getLoad(loadId)));
    }

    /**
     * Accept a load: verify the supplier's load OTP, scan the load QR, then
     * scan each bundle QR into inventory.
     */
    @PostMapping("/loads/{loadId}/accept")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleLoadResponse>> acceptLoad(
            @PathVariable String loadId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleLoadService.receiveLoad(loadId, authentication.getName(), qrId,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Download the bundles this retailer accepted (PDF or Excel-compatible CSV). */
    @GetMapping("/bundles/report")
    public ResponseEntity<byte[]> bundleReport(
            @RequestParam(defaultValue = "pdf") String format,
            Authentication authentication) {
        var lines = bundleReportService.retailerAccepted(authentication.getName());
        String title = "AgriSafe retailer accepted-bundles report";
        if ("csv".equalsIgnoreCase(format)) {
            byte[] body = bundleReportService.renderCsv(title, lines)
                    .getBytes(java.nio.charset.StandardCharsets.UTF_8);
            return ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                            "attachment; filename=\"agrisafe-accepted-bundles.csv\"")
                    .contentType(new org.springframework.http.MediaType("text", "csv"))
                    .body(body);
        }
        return ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"agrisafe-accepted-bundles.pdf\"")
                .contentType(org.springframework.http.MediaType.APPLICATION_PDF)
                .body(bundleReportService.renderPdf(title, lines));
    }

}