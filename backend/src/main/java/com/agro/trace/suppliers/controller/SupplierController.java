package com.agro.trace.suppliers.controller;

import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.common.dto.PagedResponse;
import com.agro.trace.lots.dto.LotResponse;
import com.agro.trace.lots.service.LotService;
import com.agro.trace.packages.dto.PackageResponse;
import com.agro.trace.packages.service.PackageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/suppliers")
@RequiredArgsConstructor
public class SupplierController {

    private final com.agro.trace.testing.service.TestingService testingService;
    private final LotService lotService;
    private final PackageService packageService;
    private final com.agro.trace.routing.service.MockRoutingService routingService;
    private final com.agro.trace.bundles.service.BundleService bundleService;
    private final com.agro.trace.bundles.service.BundleLoadService bundleLoadService;

    public record CreateLoadRequest(List<String> bundleIds) {}

    @GetMapping("/assignments")
    public ResponseEntity<ApiResponse<PagedResponse<PackageResponse>>> getAssignments(
            Authentication auth, Pageable pageable) {
        // The supplier desk shows the packages currently in the supplier's custody.
        var packages = packageService.getCustodianPackages(auth.getName(), pageable);
        return ResponseEntity.ok(ApiResponse.success(packages));
    }

    @GetMapping("/packages/available")
    public ResponseEntity<ApiResponse<PagedResponse<PackageResponse>>> getAvailablePackages(
            Authentication auth, Pageable pageable) {
        // Packages sitting at a nodal centre assigned to this supplier
        // (plus legacy unassigned packages), excluding other suppliers' loads.
        var packages = packageService.getAvailableAtNodalCenter(pageable, auth.getName());
        return ResponseEntity.ok(ApiResponse.success(packages));
    }

    @GetMapping("/packages/{packageId}")
    public ResponseEntity<ApiResponse<PackageResponse>> getPackage(@PathVariable String packageId) {
        var response = packageService.getPackage(packageId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/lots/{lotId}/packages")
    public ResponseEntity<ApiResponse<List<PackageResponse>>> getLotPackages(@PathVariable String lotId) {
        var response = packageService.getLotPackages(lotId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/packages/{packageId}/receive")
    public ResponseEntity<ApiResponse<PackageResponse>> receivePackage(
            @PathVariable String packageId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = packageService.verifyPackage(packageId, authentication.getName(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Manufacturers this supplier can dispatch packages to. */
    @GetMapping("/manufacturers")
    public ResponseEntity<ApiResponse<List<java.util.Map<String, Object>>>> listManufacturers() {
        var manufacturers = packageService.listManufacturers().stream()
                .map(u -> java.util.Map.<String, Object>of(
                        "uuid", u.getUuid(),
                        "name", u.getName() != null ? u.getName() : "",
                        "email", u.getEmail() != null ? u.getEmail() : ""))
                .toList();
        return ResponseEntity.ok(ApiResponse.success(manufacturers));
    }

    /**
     * Dispatch a package in the supplier's custody to a manufacturer. A fresh
     * QR is generated for the manufacturer to scan on arrival.
     */
    @PostMapping("/packages/{packageId}/dispatch")
    public ResponseEntity<ApiResponse<PackageResponse>> dispatchToManufacturer(
            @PathVariable String packageId,
            @RequestParam String manufacturerUuid,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = packageService.dispatchToManufacturer(packageId, authentication.getName(),
                manufacturerUuid,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /**
     * Dispatch the package on its next leg: directly to the manufacturer when
     * within range, otherwise relayed to the next nodal centre ~200km ahead.
     */
    @PostMapping("/packages/{packageId}/dispatch-next")
    public ResponseEntity<ApiResponse<PackageResponse>> dispatchNextLeg(
            @PathVariable String packageId,
            // Optional: when the nodal centre already set a destination
            // manufacturer for the package, the service uses that instead.
            @RequestParam(required = false) String manufacturerUuid,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = packageService.dispatchNextLeg(packageId, authentication.getName(), manufacturerUuid,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/route")
    public ResponseEntity<ApiResponse<?>> getRoute(
            @RequestParam String from,
            @RequestParam String to,
            @RequestParam(defaultValue = "GENERAL") String productType) {
        var route = routingService.findOptimalRoute(from, to, productType);
        return ResponseEntity.ok(ApiResponse.success(route));
    }

    // ── Bundle carrier desk ──────────────────────────────────────────
    // The supplier is the line-haul carrier between manufacturer and
    // distributor, and between distributor and retailer.

    /** Bundles assigned to this carrier (in transit) or already in hand. */
    @GetMapping("/bundles")
    public ResponseEntity<ApiResponse<List<com.agro.trace.bundles.dto.BundleResponse>>> getBundles(
            Authentication auth) {
        return ResponseEntity.ok(ApiResponse.success(bundleService.getSupplierDesk(auth.getName())));
    }

    @GetMapping("/bundles/{bundleId}")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleResponse>> getBundle(
            @PathVariable String bundleId) {
        return ResponseEntity.ok(ApiResponse.success(bundleService.getBundle(bundleId)));
    }

    /** Scan the bundle QR and take custody as carrier (OTP must be verified). */
    @PostMapping("/bundles/{bundleId}/receive")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleResponse>> receiveBundle(
            @PathVariable String bundleId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleService.supplierReceive(bundleId, authentication.getName(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                qrId, locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Hand the bundle to a distribution centre or the routed retailer. */
    @PostMapping("/bundles/{bundleId}/dispatch/{receiverUuid}")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleResponse>> dispatchBundle(
            @PathVariable String bundleId,
            @PathVariable String receiverUuid,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleService.supplierDispatch(bundleId, authentication.getName(), receiverUuid,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Distribution centres this carrier can deliver a bundle to. */
    @GetMapping("/distributors")
    public ResponseEntity<ApiResponse<List<java.util.Map<String, Object>>>> listDistributors() {
        var distributors = bundleService.listDistributors().stream()
                .map(u -> java.util.Map.<String, Object>of(
                        "uuid", u.getUuid(),
                        "name", u.getName() != null ? u.getName() : "",
                        "email", u.getEmail() != null ? u.getEmail() : ""))
                .toList();
        return ResponseEntity.ok(ApiResponse.success(distributors));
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

    /** Loads this supplier created, carries or receives. */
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

    /** Group bundles in your custody into one load with a single load QR. */
    @PostMapping("/loads")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleLoadResponse>> createLoad(
            @RequestBody CreateLoadRequest request,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleLoadService.createLoad(request.bundleIds(), authentication.getName(), null,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED)
                .body(ApiResponse.created(response));
    }

    /** Hand the load to a distribution centre (one OTP, one load QR). */
    @PostMapping("/loads/{loadId}/dispatch/{receiverUuid}")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleLoadResponse>> dispatchLoad(
            @PathVariable String loadId,
            @PathVariable String receiverUuid,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = bundleLoadService.dispatchLoad(loadId, authentication.getName(), receiverUuid,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Scan the load QR to take a load into custody. */
    @PostMapping("/loads/{loadId}/receive")
    public ResponseEntity<ApiResponse<com.agro.trace.bundles.dto.BundleLoadResponse>> receiveLoad(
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

}