package com.agro.trace.packages.controller;

import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.packages.dto.PackageSplitRequest;
import com.agro.trace.packages.dto.PackageResponse;
import com.agro.trace.packages.service.PackageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/nodal-centers")
@RequiredArgsConstructor
public class PackageController {

    private final PackageService packageService;

    /** Standard sack/can sizes for a lot, before anything is split. */
    @GetMapping("/lots/{lotId}/packaging-plan")
    public ResponseEntity<ApiResponse<List<java.math.BigDecimal>>> packagingPlan(@PathVariable String lotId) {
        return ResponseEntity.ok(ApiResponse.success(packageService.packagingPlan(lotId)));
    }

    @PostMapping("/lots/{lotId}/split")
    public ResponseEntity<ApiResponse<List<PackageResponse>>> splitLot(
            @PathVariable String lotId,
            @Valid @RequestBody PackageSplitRequest request,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = packageService.splitLot(lotId, request, authentication.getName(),
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(response));
    }

    /** Relay arrivals waiting for a nodal centre scan. */
    @GetMapping("/packages/relay-incoming")
    public ResponseEntity<ApiResponse<List<PackageResponse>>> listRelayIncoming() {
        return ResponseEntity.ok(ApiResponse.success(packageService.listRelayIncoming()));
    }

    @GetMapping("/packages/{packageId}")
    public ResponseEntity<ApiResponse<PackageResponse>> getPackage(@PathVariable String packageId) {
        var response = packageService.getPackage(packageId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Packages stopped at this centre: quarantined, failed or on hold. */
    @GetMapping("/blocked-packages")
    public ResponseEntity<ApiResponse<List<PackageResponse>>> blockedPackages(
            org.springframework.security.core.Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(
                packageService.getBlockedPackages(authentication.getName())));
    }

    /** Packed lots: lots split at a nodal centre, with each package QR. */
    @GetMapping("/packed-lots")
    public ResponseEntity<ApiResponse<List<com.agro.trace.packages.dto.PackedLotResponse>>> getPackedLots() {
        return ResponseEntity.ok(ApiResponse.success(packageService.getPackedLots()));
    }

    /** Manufacturer plants a package can be headed to. */
    @GetMapping("/destinations")
    public ResponseEntity<ApiResponse<List<com.agro.trace.packages.dto.DestinationOptionResponse>>> destinations() {
        return ResponseEntity.ok(ApiResponse.success(packageService.destinations()));
    }

    /** Destination choices for one lot, with distance + planned mode from its centre. */
    @GetMapping("/lots/{lotId}/destination-options")
    public ResponseEntity<ApiResponse<List<com.agro.trace.packages.dto.DestinationOptionResponse>>> destinationOptions(
            @PathVariable String lotId) {
        return ResponseEntity.ok(ApiResponse.success(packageService.destinationOptionsForLot(lotId)));
    }

    /** Redirect one sub-lot to a different plant while it is at the centre. */
    @PostMapping("/packages/{packageId}/destination")
    public ResponseEntity<ApiResponse<PackageResponse>> setPackageDestination(
            @PathVariable String packageId,
            @RequestParam String manufacturerUuid,
            Authentication authentication) {
        var response = packageService.setPackageDestination(packageId, manufacturerUuid, authentication.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/lots/{lotId}/packages")
    public ResponseEntity<ApiResponse<List<PackageResponse>>> getLotPackages(@PathVariable String lotId) {
        var response = packageService.getLotPackages(lotId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Nodal centre scans a relayed package's QR on arrival (re-test follows). */
    @PostMapping("/packages/{packageId}/receive-relay")
    public ResponseEntity<ApiResponse<PackageResponse>> receiveRelay(
            @PathVariable String packageId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = packageService.receiveRelay(packageId, authentication.getName(),
                qrId,
                latitude != null ? java.math.BigDecimal.valueOf(latitude) : null,
                longitude != null ? java.math.BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/packages/{packageId}/verify")
    public ResponseEntity<ApiResponse<PackageResponse>> verifyPackage(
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
}