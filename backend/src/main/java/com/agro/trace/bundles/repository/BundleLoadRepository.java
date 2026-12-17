package com.agro.trace.bundles.repository;

import com.agro.trace.bundles.domain.BundleLoad;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BundleLoadRepository extends JpaRepository<BundleLoad, Long> {
    Optional<BundleLoad> findByLoadId(String loadId);
    Optional<BundleLoad> findByQrId(String qrId);
    List<BundleLoad> findByCreatedByUuidOrCarrierUuidOrReceiverUuidOrderByCreatedAtDesc(
            String createdByUuid, String carrierUuid, String receiverUuid);
}
