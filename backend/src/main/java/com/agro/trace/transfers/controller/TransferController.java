package com.agro.trace.transfers.controller;

import com.agro.trace.common.dto.ApiResponse;
import com.agro.trace.transfers.dto.IssuedOtpResponse;
import com.agro.trace.transfers.dto.OtpInfoResponse;
import com.agro.trace.transfers.service.TransferOtpService;
import com.agro.trace.users.domain.User;
import com.agro.trace.users.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Carrier transfer OTPs: the carrier (supplier/distributor) issues an OTP
 * for a batch; the receiver verifies it at the next node.
 */
@RestController
@RequestMapping("/transfers")
@RequiredArgsConstructor
public class TransferController {

    private final TransferOtpService transferOtpService;
    private final UserRepository userRepository;

    public record CreateOtpRequest(String receiverUuid, String objectType, List<String> objectIds) {}
    public record VerifyOtpRequest(String otp, String objectId) {}

    @PostMapping("/otp")
    public ResponseEntity<ApiResponse<IssuedOtpResponse>> createOtp(
            @RequestBody CreateOtpRequest request,
            Authentication authentication) {
        var issued = transferOtpService.createOtp(
                authentication.getName(),
                request.receiverUuid(),
                request.objectType() != null ? request.objectType() : "PACKAGE",
                request.objectIds() != null ? request.objectIds() : List.of());
        User receiver = request.receiverUuid() == null ? null
                : userRepository.findByUuid(request.receiverUuid()).orElse(null);
        return ResponseEntity.ok(ApiResponse.success(new IssuedOtpResponse(
                issued.otp(),
                issued.expiresAt(),
                receiver != null ? receiver.getName() : null,
                receiver != null ? receiver.getEmail() : null,
                receiver != null && receiver.getUserType() != null ? receiver.getUserType().name() : null)));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<ApiResponse<Map<String, Object>>> verifyOtp(
            @RequestBody VerifyOtpRequest request,
            Authentication authentication) {
        transferOtpService.verifyOtp(authentication.getName(), request.objectId(), request.otp());
        return ResponseEntity.ok(ApiResponse.success(Map.of(
                "verified", true,
                "verifiedAt", Instant.now().toString())));
    }

    /**
     * Who sent the code for this object and who is meant to verify it.
     * Used by the receiving screen to greet the sender by name. No code.
     */
    @GetMapping("/otp/{objectId}")
    public ResponseEntity<ApiResponse<OtpInfoResponse>> otpInfo(@PathVariable String objectId) {
        var entry = transferOtpService.latest(objectId).orElse(null);
        if (entry == null) {
            return ResponseEntity.ok(ApiResponse.success(new OtpInfoResponse(
                    objectId, null, null, null, null, null, null, false, null, null)));
        }
        User carrier = entry.getCarrierUuid() == null ? null
                : userRepository.findByUuid(entry.getCarrierUuid()).orElse(null);
        User receiver = entry.getReceiverUuid() == null ? null
                : userRepository.findByUuid(entry.getReceiverUuid()).orElse(null);
        return ResponseEntity.ok(ApiResponse.success(new OtpInfoResponse(
                objectId,
                carrier != null ? carrier.getName() : null,
                carrier != null ? carrier.getEmail() : null,
                carrier != null && carrier.getUserType() != null ? carrier.getUserType().name() : null,
                receiver != null ? receiver.getName() : null,
                receiver != null ? receiver.getEmail() : null,
                receiver != null && receiver.getUserType() != null ? receiver.getUserType().name() : null,
                entry.getVerifiedAt() != null,
                entry.getCreatedAt(),
                entry.getExpiresAt())));
    }
}
