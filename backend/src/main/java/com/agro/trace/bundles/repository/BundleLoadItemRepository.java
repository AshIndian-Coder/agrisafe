package com.agro.trace.bundles.repository;

import com.agro.trace.bundles.domain.BundleLoadItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BundleLoadItemRepository extends JpaRepository<BundleLoadItem, Long> {
    List<BundleLoadItem> findByLoadId(String loadId);
    Optional<BundleLoadItem> findFirstByBundleIdOrderByIdDesc(String bundleId);
}
