package com.agro.trace.fraud.service;

import com.agro.trace.bundles.repository.BundleRepository;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.manufacturing.repository.ManufacturerLotRepository;
import com.agro.trace.packages.repository.PackageRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Stops a suspect chain branch the moment fraud is detected.
 *
 * <p>A replayed QR or fabricated test result quarantines the scanned object,
 * its parent lot and every sibling package of that lot. Downstream desks
 * already refuse quarantined objects, so the branch cannot move further.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ChainContainmentService {

    private final PackageRepository packageRepository;
    private final LotRepository lotRepository;
    private final BundleRepository bundleRepository;
    private final ManufacturerLotRepository manufacturerLotRepository;

    @Transactional
    public int quarantine(String objectType, String objectId, String actorUuid, String reason) {
        if (objectType == null || objectId == null) {
            return 0;
        }
        int affected = switch (objectType.toUpperCase()) {
            case "PACKAGE" -> packageRepository.findByPackageId(objectId)
                    .map(pkg -> {
                        int n = quarantinePackage(pkg, reason);
                        return n + lotRepository.findByLotId(pkg.getLotId())
                                .map(lot -> quarantineLot(lot, reason))
                                .orElse(0);
                    })
                    .orElse(0);
            case "LOT" -> lotRepository.findByLotId(objectId)
                    .map(lot -> quarantineLot(lot, reason))
                    .orElse(0);
            case "BUNDLE" -> bundleRepository.findByBundleId(objectId)
                    .map(bundle -> {
                        bundle.setQuarantined(true);
                        bundle.setStatus(LotStatus.QUARANTINED);
                        bundleRepository.save(bundle);
                        return 1;
                    })
                    .orElse(0);
            case "MANUFACTURER_LOT" -> manufacturerLotRepository.findByManufacturerLotId(objectId)
                    .map(mfg -> {
                        mfg.setStatus(LotStatus.QUARANTINED);
                        manufacturerLotRepository.save(mfg);
                        return 1;
                    })
                    .orElse(0);
            default -> 0;
        };
        log.warn("Chain containment by {} on {}:{} ({} object(s)): {}",
                actorUuid, objectType, objectId, affected, reason);
        return affected;
    }

    private int quarantineLot(com.agro.trace.lots.domain.Lot lot, String reason) {
        int affected = 0;
        if (lot.getStatus() != LotStatus.QUARANTINED) {
            lot.setStatus(LotStatus.QUARANTINED);
            lotRepository.save(lot);
            affected++;
        }
        for (com.agro.trace.packages.domain.Package pkg : packageRepository.findByLotId(lot.getLotId())) {
            affected += quarantinePackage(pkg, reason);
        }
        return affected;
    }

    private int quarantinePackage(com.agro.trace.packages.domain.Package pkg, String reason) {
        if (pkg.isQuarantined() && pkg.getStatus() == LotStatus.QUARANTINED) {
            return 0;
        }
        pkg.setQuarantined(true);
        pkg.setStatus(LotStatus.QUARANTINED);
        pkg.setNotes(appendReason(pkg.getNotes(), reason));
        packageRepository.save(pkg);
        return 1;
    }

    private String appendReason(String notes, String reason) {
        String line = "[QUARANTINED] " + reason;
        if (notes == null || notes.isBlank()) {
            return line;
        }
        return notes + " | " + line;
    }
}
