package com.agro.trace.bundles.domain;

import com.agro.trace.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One bundle inside a load. */
@Entity
@Table(name = "bundle_load_items")
@Getter
@Setter
@NoArgsConstructor
public class BundleLoadItem extends BaseEntity {

    @Column(name = "load_id", nullable = false, length = 64)
    private String loadId;

    @Column(name = "bundle_id", nullable = false, length = 64)
    private String bundleId;
}
