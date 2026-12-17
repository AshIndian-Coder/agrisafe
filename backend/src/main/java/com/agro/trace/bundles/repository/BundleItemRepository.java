package com.agro.trace.bundles.repository;

import com.agro.trace.bundles.domain.BundleItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BundleItemRepository extends JpaRepository<BundleItem, Long> {
    List<BundleItem> findByBundleIdOrderByItemNumberAsc(String bundleId);
}
