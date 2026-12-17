package com.agro.trace.distribution.controller;

import com.agro.trace.bundles.dto.BundleResponse;
import com.agro.trace.bundles.service.BundleService;
import com.agro.trace.common.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/distributors")
@RequiredArgsConstructor
public class DistributorController {

    private final com.agro.trace.testing.service.TestingService testingService;
    private final BundleService bundleService;
    private final com.agro.trace.bundles.service.BundleReportService bundleReportService;
    private final com.agro.trace.bundles.service.BundleLoadService bundleLoadService;

    public record CreateLoadRequest(List<String> bundleIds, String retailerUuid) {}

    @GetMapping("/bundles/available")
    public ResponseEntity<ApiResponse<List<BundleResponse>>> getAvailableBundles(Authentication auth) {
        var response = bundleService.getDistributorDesk(auth.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/bundles/{bundleId}")
    public ResponseEntity<ApiResponse<BundleResponse>> getBundle(@PathVariable String bundleId) {
        var response = bundleService.getBundle(bundleId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /**
     * Download the bundle load report for the bundles in this distribution
     * centre's custody: PDF for printing, CSV for Excel/Sheets.
     */
    @GetMapping("/bundles/report")
    public ResponseEntity<byte[]> bundleReport(
            @RequestParam(defaultValue = "pdf") String format,
            Authentication authentication) {
        var lines = bundleReportService.distributorLoad(authentication.getName());
        String title = "AgriSafe distribution centre bundle report";
        if ("csv".equalsIgnoreCase(format)) {
            byte[] body = bundleReportService.renderCsv(title, lines)
                    .getBytes(java.nio.charset.StandardCharsets.UTF_8);
            return ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                            "attachment; filename=\"agrisafe-bundles.csv\"")
                    .contentType(new org.springframework.http.MediaType("text", "csv"))
                    .body(body);
        }
        return ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"agrisafe-bundles.pdf\"")
                .contentType(org.springframework.http.MediaType.APPLICATION_PDF)
                .body(bundleReportService.renderPdf(title, lines));
    }

    // ── Bundle loads ────────────────────────────────────────────────

    /** Loads this distribution centre created, carried or receives. */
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
     * Send selected bundles to one retailer as a load: the bundles are grouped,
     * a supplier carrier is assigned and the carrier receives the load OTP.
     */
    @PostMapping("/loads/send")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleLoadResponse>> sendLoad(
            @RequestBody CreateLoadRequest request,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var created = bundleLoadService.createLoad(
                request.bundleIds(), authentication.getName(), request.retailerUuid(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        var response = bundleLoadService.dispatchLoad(created.loadId(), authentication.getName(), null,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Scan the load QR and take the whole load into the distribution centre. */
    @PostMapping("/loads/{loadId}/receive")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleLoadResponse>> receiveLoad(
            @PathVariable String loadId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleLoadService.receiveLoad(loadId, authentication.getName(),
                qrId,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Retailers this distributor can release bundles to. */
    @GetMapping("/retailers")
    public ResponseEntity<ApiResponse<List<java.util.Map<String, Object>>>> listRetailers() {
        var retailers = bundleService.listRetailers().stream()
                .map(u -> java.util.Map.<String, Object>of(
                        "uuid", u.getUuid(),
                        "name", u.getName() != null ? u.getName() : "",
                        "email", u.getEmail() != null ? u.getEmail() : ""))
                .toList();
        return ResponseEntity.ok(ApiResponse.success(retailers));
    }

    @PostMapping("/bundles/{bundleId}/receive")
    public ResponseEntity<ApiResponse<BundleResponse>> receiveBundle(
            @PathVariable String bundleId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleService.receiveBundle(bundleId, authentication.getName(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                qrId, locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/bundles/{bundleId}/verify")
    public ResponseEntity<ApiResponse<BundleResponse>> verifyBundle(
            @PathVariable String bundleId,
            Authentication authentication) {
        var response = bundleService.verifyDistributor(bundleId, authentication.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/bundles/{bundleId}/dispatch/{retailerUuid}")
    public ResponseEntity<ApiResponse<BundleResponse>> dispatchToRetailer(
            @PathVariable String bundleId,
            @PathVariable String retailerUuid,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleService.dispatchToRetailer(bundleId, retailerUuid, authentication.getName(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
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

}