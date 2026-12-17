package com.agro.trace.traceability.controller;

import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.traceability.domain.TraceEvent;
import com.agro.trace.traceability.service.TraceEventService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Generic traceability lookup for any object (LOT, PACKAGE, BUNDLE, ...),
 * in chronological order. Events carry the actor role, the real GPS fix and
 * the place name recorded at handover time.
 */
@RestController
@RequestMapping("/trace")
@RequiredArgsConstructor
public class TraceController {

    private final TraceEventService traceEventService;

    @GetMapping("/{objectType}/{objectId}")
    public ResponseEntity<ApiResponse<List<TraceEvent>>> getTrace(
            @PathVariable String objectType,
            @PathVariable String objectId) {
        var trace = traceEventService.getObjectTraceAll(objectType, objectId);
        return ResponseEntity.ok(ApiResponse.success(trace));
    }
}
