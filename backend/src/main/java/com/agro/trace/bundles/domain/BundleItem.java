package com.agro.trace.bundles.domain;

import com.agro.trace.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One numbered item inside a bundle. All items of a bundle share the same
 * item QR (a child credential of the bundle QR), so scanning any item
 * resolves back to its bundle.
 */
@Entity
@Table(name = "bundle_items")
@Getter
@Setter
@NoArgsConstructor
public class BundleItem extends BaseEntity {

    @Column(name = "bundle_id", nullable = false, length = 64)
    private String bundleId;

    @Column(name = "item_number", nullable = false)
    private int itemNumber;

    @Column(name = "item_qr_id", nullable = false, length = 64)
    private String itemQrId;
}
