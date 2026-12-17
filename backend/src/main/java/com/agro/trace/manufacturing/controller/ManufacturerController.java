package com.agro.trace.manufacturing.controller;

import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.manufacturing.dto.ManufacturerLotCreateRequest;
import com.agro.trace.manufacturing.dto.ManufacturerLotResponse;
import com.agro.trace.manufacturing.service.ManufacturerService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/manufacturers")
@RequiredArgsConstructor
public class ManufacturerController {

    private final com.agro.trace.testing.service.TestingService testingService;
    private final ManufacturerService manufacturerService;
    private final com.agro.trace.bundles.service.BundleService bundleService;

    @PostMapping("/lots")
    public ResponseEntity<ApiResponse<ManufacturerLotResponse>> createManufacturerLot(
            @Valid @RequestBody ManufacturerLotCreateRequest request,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            Authentication authentication) {
        var response = manufacturerService.createManufacturerLot(request, authentication.getName(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(response));
    }

    @GetMapping("/lots/{manufacturerLotId}")
    public ResponseEntity<ApiResponse<ManufacturerLotResponse>> getManufacturerLot(
            @PathVariable String manufacturerLotId) {
        var response = manufacturerService.getManufacturerLot(manufacturerLotId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/lots")
    public ResponseEntity<ApiResponse<List<ManufacturerLotResponse>>> getManufacturerLots(
            Authentication authentication) {
        var response = manufacturerService.getManufacturerLots(authentication.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Packages suppliers dispatched to this manufacturer (scan to receive). */
    @GetMapping("/packages/queue")
    public ResponseEntity<ApiResponse<List<com.agro.trace.packages.dto.PackageResponse>>> getReceivedQueue(
            Authentication authentication) {
        var response = manufacturerService.getReceivedQueue(authentication.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/packages/{packageId}")
    public ResponseEntity<ApiResponse<com.agro.trace.packages.dto.PackageResponse>> getPackage(
            @PathVariable String packageId) {
        return ResponseEntity.ok(ApiResponse.success(manufacturerService.getPackage(packageId)));
    }

    /** Scan the supplier-stuck QR and approve receipt at the plant. */
    @PostMapping("/packages/{packageId}/receive")
    public ResponseEntity<ApiResponse<com.agro.trace.packages.dto.PackageResponse>> receivePackage(
            @PathVariable String packageId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = manufacturerService.receivePackage(packageId, authentication.getName(),
                qrId,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/lots/{manufacturerLotId}/lineage")
    public ResponseEntity<ApiResponse<com.agro.trace.manufacturing.dto.ManufacturerLotLineageResponse>> getLineage(
            @PathVariable String manufacturerLotId) {
        return ResponseEntity.ok(ApiResponse.success(manufacturerService.getLineage(manufacturerLotId)));
    }

    @PostMapping("/lots/{manufacturerLotId}/bundles")
    public ResponseEntity<ApiResponse<List<ManufacturerLotResponse.BundleResponse>>> createBundles(
            @PathVariable String manufacturerLotId,
            @RequestParam String bundleType,
            @RequestParam int bundleCount,
            @RequestParam(defaultValue = "1") int itemsPerBundle,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = manufacturerService.createBundles(manufacturerLotId, bundleType, bundleCount,
                itemsPerBundle, authentication.getName(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(response));
    }

    /**
     * Dispatch a finished bundle directly to a distribution centre. The
     * distributor sees it in transit, verifies the OTP and scans it in.
     */
    @PostMapping("/bundles/{bundleId}/dispatch")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleResponse>> dispatchBundle(
            @PathVariable String bundleId,
            @RequestParam(required = false) String distributorUuid,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleService.dispatchToDistributor(bundleId, authentication.getName(),
                distributorUuid,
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