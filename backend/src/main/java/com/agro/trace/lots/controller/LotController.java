package com.agro.trace.lots.controller;

import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.lots.dto.LotResponse;
import com.agro.trace.lots.service.LotService;
import com.agro.trace.traceability.service.TraceEventService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;

@RestController
@RequestMapping("/lots")
@RequiredArgsConstructor
public class LotController {

    private final LotService lotService;
    private final TraceEventService traceEventService;

    @GetMapping("/{lotId}")
    public ResponseEntity<ApiResponse<LotResponse>> getLot(@PathVariable String lotId) {
        var response = lotService.getLot(lotId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{lotId}/accept")
    public ResponseEntity<ApiResponse<LotResponse>> acceptLot(            @PathVariable String lotId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = lotService.acceptLot(lotId, authentication.getName(),
                latitude != null ? BigDecimal.valueOf(latitude) : null,
                longitude != null ? BigDecimal.valueOf(longitude) : null,
                qrId, locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Lots waiting at nodal centres (accepted by agents + already here). */
    @GetMapping("/nodal-incoming")
    public ResponseEntity<ApiResponse<java.util.List<LotResponse>>> getNodalIncoming(
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.success(
                lotService.getNodalIncoming(authentication.getName())));
    }

    /** Nodal centre scans the collecting agent's QR and takes the lot in. */
    @PostMapping("/{lotId}/receive-at-nodal")
    public ResponseEntity<ApiResponse<LotResponse>> receiveAtNodal(
            @PathVariable String lotId,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) String qrId,
            @RequestParam(required = false) String locationName,
            Authentication authentication) {
        var response = lotService.receiveAtNodal(lotId, authentication.getName(),
                qrId,
                latitude != null ? BigDecimal.valueOf(latitude) : null,
                longitude != null ? BigDecimal.valueOf(longitude) : null,
                locationName);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Nodal centre sets where this lot is headed (destination manufacturer plant). */
    @PostMapping("/{lotId}/destination")
    public ResponseEntity<ApiResponse<LotResponse>> setDestination(
            @PathVariable String lotId,
            @RequestParam String manufacturerUuid,
            Authentication authentication) {
        var response = lotService.setDestination(lotId, manufacturerUuid, authentication.getName());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{lotId}/trace")
    public ResponseEntity<ApiResponse<?>> getLotTrace(@PathVariable String lotId) {
        var trace = traceEventService.getObjectTraceAll("LOT", lotId);
        return ResponseEntity.ok(ApiResponse.success(trace));
    }
}