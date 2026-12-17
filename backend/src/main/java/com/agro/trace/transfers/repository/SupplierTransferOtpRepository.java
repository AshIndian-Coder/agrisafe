package com.agro.trace.transfers.repository;

import com.agro.trace.transfers.domain.SupplierTransferOtp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

@Repository
public interface SupplierTransferOtpRepository extends JpaRepository<SupplierTransferOtp, Long> {
    List<SupplierTransferOtp> findByObjectIdsContainingAndExpiresAtAfter(String objectIdFragment, Instant now);

    List<SupplierTransferOtp> findByObjectIdsContaining(String objectIdFragment);

    List<SupplierTransferOtp> findByReceiverUuidAndExpiresAtAfter(String receiverUuid, Instant now);

    /** Housekeeping: drop rows long after they stopped being usable. */
    long deleteByExpiresAtBefore(Instant cutoff);
}
