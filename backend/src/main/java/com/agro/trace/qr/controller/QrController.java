package com.agro.trace.qr.controller;

import com.agro.trace.qr.dto.QrCredentialResponse;
import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.qr.service.QrCodeGenerator;
import com.agro.trace.qr.service.QrService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/qr")
@RequiredArgsConstructor
public class QrController {

    private final QrService qrService;
    private final QrCodeGenerator qrCodeGenerator;
    private final com.agro.trace.bundles.repository.BundleRepository bundleRepository;

    /**
     * Get QR code details (backend state).
     * The signing secret is never included in this response.
     */
    @GetMapping("/{qrId}")
    public ResponseEntity<ApiResponse<QrCredentialResponse>> getQrDetails(@PathVariable String qrId) {
        var qr = qrService.getQrDetails(qrId);
        return ResponseEntity.ok(ApiResponse.success(QrCredentialResponse.from(qr)));
    }

    /**
     * Generate and return a QR code PNG image for the given QR ID.
     * Frontend can display this image or download it for printing.
     * URL format: /api/v1/qr/{qrId}/image
     */
    @GetMapping(value = "/{qrId}/image", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> getQrImage(@PathVariable String qrId) {
        // Verify QR exists
        qrService.getQrDetails(qrId);

        byte[] image = qrCodeGenerator.generateQrCodeImage(qrId);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.IMAGE_PNG);
        headers.setContentLength(image.length);
        headers.setCacheControl("public, max-age=3600");

        return ResponseEntity.ok().headers(headers).body(image);
    }

    /**
     * Validate the current state of a QR (without consuming it).
     */
    @GetMapping("/{qrId}/validate")
    public ResponseEntity<ApiResponse<QrCredentialResponse>> validateQr(@PathVariable String qrId) {
        var qr = qrService.validateQrStatus(qrId);
        return ResponseEntity.ok(ApiResponse.success(QrCredentialResponse.from(qr)));
    }

    /**
     * Resolve any scanned QR (bundle QR or an item QR inside a bundle) to the
     * object it belongs to. Item scans resolve to their parent bundle.
     */
    @GetMapping("/{qrId}/resolve")
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> resolveQr(@PathVariable String qrId) {
        var credential = qrService.getQrDetails(qrId);
        java.util.Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("qrId", credential.getQrId());
        out.put("objectType", credential.getObjectType());
        out.put("objectId", credential.getObjectId());
        out.put("stage", credential.getStage());
        out.put("status", credential.getStatus() != null ? credential.getStatus().name() : null);

        String bundleId = null;
        if ("BUNDLE_ITEM".equals(credential.getObjectType()) || "BUNDLE".equals(credential.getObjectType())) {
            bundleId = credential.getObjectId();
        }
        if (bundleId != null) {
            out.put("bundleId", bundleId);
            bundleRepository.findByBundleId(bundleId).ifPresent(b ->
                    out.put("manufacturerLotId", b.getManufacturerLotId()));
        }
        return ResponseEntity.ok(ApiResponse.success(out));
    }

    /**
     * Report a rescan of an already-consumed QR. The receiving app calls this
     * the moment a scan decodes a consumed code; a critical flag is raised
     * for the government/police desk and the chain branch is quarantined.
     */
    @PostMapping("/{qrId}/report-rescan")
    public ResponseEntity<ApiResponse<QrCredentialResponse>> reportRescan(
            @PathVariable String qrId,
            @RequestBody(required = false) java.util.Map<String, Object> body,
            org.springframework.security.core.Authentication authentication) {
        java.math.BigDecimal lat = null;
        java.math.BigDecimal lng = null;
        if (body != null) {
            Object la = body.get("latitude");
            Object lo = body.get("longitude");
            if (la != null) lat = new java.math.BigDecimal(String.valueOf(la));
            if (lo != null) lng = new java.math.BigDecimal(String.valueOf(lo));
        }
        String role = authentication != null && authentication.getAuthorities() != null
                ? authentication.getAuthorities().stream().map(Object::toString).findFirst().orElse(null)
                : null;
        var qr = qrService.reportRescan(qrId, authentication != null ? authentication.getName() : null,
                role, lat, lng);
        return ResponseEntity.ok(ApiResponse.success(QrCredentialResponse.from(qr)));
    }

}
