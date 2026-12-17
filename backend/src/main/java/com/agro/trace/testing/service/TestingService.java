package com.agro.trace.testing.service;

import com.agro.trace.blockchain.BlockchainAnchorService;
import com.agro.trace.common.domain.ActionType;
import com.agro.trace.common.domain.FlagSeverity;
import com.agro.trace.common.domain.TestResult;
import com.agro.trace.common.domain.LotStatus;
import com.agro.trace.common.exception.BusinessException;
import com.agro.trace.common.exception.EntityNotFoundException;
import com.agro.trace.packages.domain.Package;
import com.agro.trace.packages.dto.PackageResponse;
import com.agro.trace.packages.repository.PackageRepository;
import com.agro.trace.lots.domain.Lot;
import com.agro.trace.lots.repository.LotRepository;
import com.agro.trace.products.domain.Product;
import com.agro.trace.products.repository.ProductRepository;
import com.agro.trace.standards.domain.StandardRequirement;
import com.agro.trace.standards.repository.StandardRequirementRepository;
import com.agro.trace.testing.domain.TestRecord;
import com.agro.trace.testing.dto.PackageTestContextResponse;
import com.agro.trace.testing.dto.StandardRequirementResponse;
import com.agro.trace.testing.dto.TestSubmitRequest;
import com.agro.trace.testing.dto.TestResultResponse;
import com.agro.trace.testing.repository.TestRecordRepository;
import com.agro.trace.traceability.service.TraceEventService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class TestingService {

    private final TestRecordRepository testRecordRepository;
    private final PackageRepository packageRepository;
    private final StandardRequirementRepository standardRequirementRepository;
    private final TraceEventService traceEventService;
    private final com.agro.trace.qr.service.QrService qrService;
    private final com.agro.trace.fraud.service.FlagService flagService;
    private final com.agro.trace.fraud.service.TestDataAnomalyDetector anomalyDetector;
    private final BlockchainAnchorService blockchainAnchorService;
    private final LotRepository lotRepository;
    private final ProductRepository productRepository;
    private final com.agro.trace.users.repository.UserRepository userRepository;
    private final com.agro.trace.notifications.service.NotificationProvider notificationProvider;
    private final com.agro.trace.complaints.repository.ComplaintRepository complaintRepository;
    private final TestRequestService testRequestService;

    @Transactional
    public TestResultResponse submitTest(TestSubmitRequest request, String testerUuid) {
        // Verify the package exists
        Package pkg = packageRepository.findByPackageId(request.packageId())
                .orElseThrow(() -> new EntityNotFoundException("Package", request.packageId()));

        // Consume QR if provided (tester scans the package QR before testing).
        // The scanned QR must be this package's current credential; this
        // scan spends one life of the package's stage allowance.
        if (request.qrId() != null && !request.qrId().isBlank()) {
            if (pkg.getQrId() != null && !pkg.getQrId().equals(request.qrId())) {
                throw new BusinessException("QR_MISMATCH",
                        "This QR code does not belong to package " + request.packageId() + ".", 400);
            }
            qrService.consumeQr(request.qrId(), testerUuid,
                    request.latitude(), request.longitude(), "TESTING_AGENT");
            qrService.advanceStage(request.qrId(), "TESTED_AT_NODAL");
        }

        // Get the applicable standard requirement
        StandardRequirement standard = null;
        if (request.standardRequirementId() != null) {
            standard = standardRequirementRepository.findById(request.standardRequirementId())
                    .orElse(null);
        }

        // Evaluate the test result against standard
        TestResult result = evaluateTest(request.measuredValue(), standard);

        String testRecordId = "TEST-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();

        TestRecord record = new TestRecord();
        record.setTestRecordId(testRecordId);
        record.setObjectType("PACKAGE");
        record.setObjectId(request.packageId());
        record.setTestProfileId(request.testProfileId());
        record.setTestDefinitionId(request.testDefinitionId() != null
                ? request.testDefinitionId()
                : (standard != null ? standard.getId() : null));
        record.setTesterUuid(testerUuid);
        record.setMeasurementSource("SIMULATED");
        record.setMeasuredValue(request.measuredValue());
        record.setUnit(request.unit());
        record.setResult(result);
        if (standard != null) {
            record.setStandardVersionId(standard.getStandardId());
            record.setStandardName(standard.getTestName());
            record.setMinThreshold(standard.getMinimumValue() != null ? standard.getMinimumValue().toString() : null);
            record.setMaxThreshold(standard.getMaximumValue() != null ? standard.getMaximumValue().toString() : null);
        }
        record.setMandatory(request.mandatory());
        record.setTestedAt(Instant.now());
        record.setFinalized(true);
        record.setQrId(request.qrId());

        record = testRecordRepository.save(record);

        // Update package testing status
        updatePackageTestingStatus(pkg, result);

        // If test FAILED, create a flag for government investigation
        if (result == TestResult.FAIL && request.mandatory()) {
            flagService.createFlag("QUALITY_TEST_FAILED", FlagSeverity.HIGH,
                    "PACKAGE", request.packageId(),
                    testerUuid,
                    "Mandatory test FAILED: " + (standard != null ? standard.getTestName() : "Unknown test")
                    + " (value: " + request.measuredValue() + " "
                    + request.unit() + ", required: "
                    + (standard != null ? standard.getMinimumValue() + " - " + standard.getMaximumValue() : "N/A") + ")",
                    "{\"testRecordId\":\"" + testRecordId + "\"}");
            log.warn("Test FAILED flag created for package {}, test record {}", request.packageId(), testRecordId);
        }

        // ── Cross-hop comparison ──────────────────────────────────────────
        // Every re-test is compared with the previous reading for the same
        // parameter. A material drift (or a pass→fail flip) means possible
        // adulteration/deterioration in transit: block the package, flag it
        // CRITICAL and auto-file a complaint to the government desk.
        List<TestRecord> history = testRecordRepository
                .findByObjectTypeAndObjectIdOrderByTestedAtDesc("PACKAGE", request.packageId());
        final Long currentDefinitionId = record.getTestDefinitionId();
        final String currentStandardName = record.getStandardName();
        TestRecord previous = history.stream()
                .filter(h -> !h.getTestRecordId().equals(testRecordId))
                .filter(h -> (currentDefinitionId != null && Objects.equals(h.getTestDefinitionId(), currentDefinitionId))
                        || (currentStandardName != null && !currentStandardName.isBlank()
                            && currentStandardName.equals(h.getStandardName())))
                .findFirst().orElse(null);
        boolean firstEverTest = history.stream()
                .allMatch(h -> h.getTestRecordId().equals(testRecordId));

        boolean deviation = false;
        String deviationDetail = "";
        if (previous != null) {
            boolean flipToFail = previous.getResult() == TestResult.PASS && result == TestResult.FAIL;
            double driftPct = -1;
            try {
                double prevVal = Double.parseDouble(previous.getMeasuredValue());
                double currVal = Double.parseDouble(request.measuredValue());
                if (prevVal != 0) {
                    driftPct = Math.abs(currVal - prevVal) / Math.abs(prevVal) * 100.0;
                }
            } catch (Exception ignored) {
                // non-numeric readings cannot drift-compare
            }
            deviation = flipToFail || driftPct > 15.0;
            deviationDetail = "previous " + previous.getMeasuredValue() + previous.getUnit()
                    + " (" + previous.getResult() + ") -> now " + request.measuredValue()
                    + (request.unit() != null ? request.unit() : "") + " (" + result + ")"
                    + (driftPct >= 0 ? String.format(", drift %.1f%%", driftPct) : "");
        }

        if (deviation) {
            pkg.setQuarantined(true);
            pkg.setTestingStatus("FAILED");
            packageRepository.save(pkg);
            flagService.createFlag("ADULTERATION_SUSPECTED", FlagSeverity.CRITICAL,
                    "PACKAGE", request.packageId(), testerUuid,
                    "Reading drift detected for package " + request.packageId() + ": " + deviationDetail
                            + ". Package blocked pending government investigation.",
                    "{\"testRecordId\":\"" + testRecordId + "\",\"previousTestRecordId\":\""
                            + previous.getTestRecordId() + "\"}");
            var complaint = new com.agro.trace.complaints.domain.Complaint();
            complaint.setComplaintId("CMP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
            complaint.setComplainantUuid(testerUuid);
            complaint.setComplainantRole("TESTING_AGENT");
            complaint.setCategory("ADULTERATION_SUSPECTED");
            complaint.setDescription("Automatic complaint: test reading drift on package "
                    + request.packageId() + " (" + deviationDetail + "). Package blocked at "
                    + (request.locationName() != null ? request.locationName() : "testing bench") + ".");
            complaint.setRelatedLotId(pkg.getLotId());
            complaint.setStatus("OPEN");
            complaintRepository.save(complaint);
            log.warn("ADULTERATION suspected on {}: {} — blocked, flagged, complaint filed",
                    request.packageId(), deviationDetail);
        }

        // First-ever test failure at the first nodal centre: discard the lot
        // right there, stop its trail, and email the farmer about the return.
        if (firstEverTest && result == TestResult.FAIL) {
            pkg.setTestingStatus("FAILED");
            pkg.setQuarantined(true);
            packageRepository.save(pkg);
            notifyFarmerOfReturn(pkg, request, result, standard);
        }

        // Run anomaly detection on the submitted test. The detector may mark
        // the record as fabricated, so persist that flag.
        anomalyDetector.analyze(record);
        if (record.isAnomalyFlag()) {
            record = testRecordRepository.save(record);
        }

        // Record trace event with the real bench location so the timeline
        // shows where the test happened.
        String traceMeta = "{\"measuredValue\":\"" + request.measuredValue() + "\""
                + ",\"unit\":\"" + (request.unit() != null ? request.unit() : "") + "\""
                + ",\"result\":\"" + result.name() + "\""
                + ",\"standardName\":\"" + (standard != null ? standard.getTestName() : "") + "\"}";
        traceEventService.recordEvent(
                result == TestResult.PASS ? ActionType.TEST_PASSED : ActionType.TEST_FAILED,
                "PACKAGE", request.packageId(),
                testerUuid, "TESTING_AGENT",
                null, result.name(),
                request.latitude(), request.longitude(),
                request.qrId(), traceMeta,
                request.locationName()
        );

        // Anchor the test result on-chain so the outcome is tamper-evident.
        Map<String, Object> anchorPayload = new LinkedHashMap<>();
        anchorPayload.put("testRecordId", testRecordId);
        anchorPayload.put("packageId", request.packageId());
        anchorPayload.put("result", result.name());
        anchorPayload.put("measuredValue", request.measuredValue());
        anchorPayload.put("unit", request.unit());
        anchorPayload.put("testProfileId", request.testProfileId());
        anchorPayload.put("latitude", request.latitude());
        anchorPayload.put("longitude", request.longitude());
        anchorPayload.put("locationName", request.locationName());

        var anchorRef = blockchainAnchorService.anchorTestResult(
                testRecordId, request.packageId(), testerUuid, result.name(), anchorPayload);
        String chainRef = blockchainAnchorService.chainRef(anchorRef);
        if (chainRef != null) {
            record.setBlockchainRef(chainRef);
            record = testRecordRepository.save(record);
        }

        // The bench's work-order for this package is done.
        testRequestService.complete(request.packageId(), testerUuid);

        log.info("Test submitted: {} for package {} result={}", testRecordId, request.packageId(), result);
        return toResponse(record);
    }

    /**
     * Professional return notice to the farmer when the very first test at
     * the first nodal centre fails: the lot is discarded there, its trail
     * stops, and the farmer is informed by email with full details.
     */
    private void notifyFarmerOfReturn(Package pkg, TestSubmitRequest request, TestResult result,
                                      StandardRequirement standard) {
        try {
            Lot lot = lotRepository.findByLotId(pkg.getLotId()).orElse(null);
            if (lot == null) return;
            var farmer = userRepository.findByUuid(lot.getFarmerUuid()).orElse(null);
            if (farmer == null || farmer.getEmail() == null || farmer.getEmail().isBlank()) return;

            Product product = lot.getProductId() != null
                    ? productRepository.findById(lot.getProductId()).orElse(null) : null;
            String crop = product != null ? product.getProductName() : "your crop";
            String testName = standard != null ? standard.getTestName() : "quality test";
            String required = standard != null
                    ? (standard.getMinimumValue() != null ? "minimum " + standard.getMinimumValue() + " " : "")
                    + (standard.getMaximumValue() != null ? "maximum " + standard.getMaximumValue() + " " : "")
                    + (standard.getUnit() != null ? standard.getUnit() : "")
                    : "the applicable FSSAI limit";
            String place = request.locationName() != null ? request.locationName() : "the first nodal centre";

            String subject = "AgriSafe: Return notice for lot " + lot.getLotId()
                    + " — quality test at first nodal centre";
            String body = "Dear " + (farmer.getName() != null ? farmer.getName() : "Farmer") + ",\n\n"
                    + "Greetings from AgriSafe.\n\n"
                    + "We are writing to inform you that lot " + lot.getLotId() + " (" + crop + ", "
                    + pkg.getQuantity() + " " + pkg.getUnit() + ", package " + pkg.getPackageId() + ") "
                    + "was tested at " + place + " and did not pass the " + testName + ".\n\n"
                    + "Measured value: " + request.measuredValue()
                    + (request.unit() != null ? " " + request.unit() : "")
                    + "\nRequired: " + required.trim() + "\nResult: FAIL\n\n"
                    + "Because the failure occurred at the very first nodal centre, the lot has been "
                    + "discarded at that centre and its journey has been stopped there. Please arrange "
                    + "collection/return of the remaining stock from the nodal centre, and quote lot "
                    + lot.getLotId() + " when you visit.\n\n"
                    + "This decision is based solely on the recorded measurement above, which remains "
                    + "attached to the lot's permanent traceability record. If you believe the reading "
                    + "was taken in error, you may raise a complaint from the AgriSafe app and our "
                    + "government oversight desk will review the evidence.\n\n"
                    + "Thank you for farming with us.\n"
                    + "— Team AgriSafe\n"
                    + "National Agricultural Quality & Traceability Network";
            notificationProvider.sendEmail(farmer.getEmail(), subject, body);
            log.info("Return notice emailed to farmer {} for lot {} (package {})",
                    farmer.getEmail(), lot.getLotId(), pkg.getPackageId());
        } catch (Exception e) {
            log.error("Could not email farmer about lot return for package {}: {}",
                    pkg.getPackageId(), e.getMessage());
        }
    }

    private TestResult evaluateTest(String measuredValue, StandardRequirement standard) {
        if (standard == null || measuredValue == null) {
            return TestResult.PASS; // No standard configured, assume pass
        }

        try {
            BigDecimal value = new BigDecimal(measuredValue);

            if (standard.getMinimumValue() != null && value.compareTo(standard.getMinimumValue()) < 0) {
                return TestResult.FAIL;
            }
            if (standard.getMaximumValue() != null && value.compareTo(standard.getMaximumValue()) > 0) {
                return TestResult.FAIL;
            }

            return TestResult.PASS;
        } catch (NumberFormatException e) {
            log.warn("Cannot parse measured value: {}", measuredValue);
            return TestResult.HOLD;
        }
    }

    private void updatePackageTestingStatus(Package pkg, TestResult result) {
        if (result == TestResult.FAIL) {
            pkg.setTestingStatus("FAILED");
            pkg.setQuarantined(true);
        } else if (result == TestResult.PASS) {
            pkg.setTestingStatus("PASSED");
        } else {
            pkg.setTestingStatus("ON_HOLD");
        }
        packageRepository.save(pkg);
    }

    public List<TestResultResponse> getTestHistory(String packageId) {
        return testRecordRepository.findByObjectTypeAndObjectIdOrderByTestedAtDesc("PACKAGE", packageId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public TestResultResponse getTestRecord(String testRecordId) {
        TestRecord record = testRecordRepository.findByTestRecordId(testRecordId)
                .orElseThrow(() -> new EntityNotFoundException("TestRecord", testRecordId));
        return toResponse(record);
    }

    /**
     * The testing queue, read from the open work-orders. A tester assigned to a
     * centre only sees that centre's packages; an unassigned tester sees all.
     */
    public List<PackageResponse> getTestingQueue(String testerUuid) {
        String centerId = userRepository.findByUuid(testerUuid)
                .map(u -> u.getBaseCenterId())
                .orElse(null);

        List<PackageResponse> out = new java.util.ArrayList<>();
        for (var request : testRequestService.pending()) {
            if (centerId != null && !centerId.equals(request.getNodalCenterId())) continue;
            var pkg = packageRepository.findByPackageId(request.getPackageId()).orElse(null);
            if (pkg == null || pkg.isQuarantined() || pkg.isRecalled()) continue;
            if (pkg.getStatus() != LotStatus.AT_NODAL_CENTER) continue;
            out.add(toPackageResponse(pkg));
        }
        return out;
    }

    /** Tests already completed by the signed-in tester, newest first. */
    public List<TestResultResponse> getCompletedTests(String testerUuid) {
        return testRecordRepository.findByTesterUuidOrderByTestedAtDesc(testerUuid)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    /** Package + parent lot + product + FSSAI requirements for the test form. */
    public PackageTestContextResponse getPackageTestContext(String packageId) {
        Package pkg = packageRepository.findByPackageId(packageId)
                .orElseThrow(() -> new EntityNotFoundException("Package", packageId));

        Lot lot = lotRepository.findByLotId(pkg.getLotId()).orElse(null);
        Product product = lot != null && lot.getProductId() != null
                ? productRepository.findById(lot.getProductId()).orElse(null)
                : null;

        List<StandardRequirementResponse> requirements = product != null
                ? standardRequirementRepository.findByProductIdAndActiveTrue(product.getId()).stream()
                        .map(s -> new StandardRequirementResponse(
                                s.getId(), s.getTestCode(), s.getTestName(), s.getParameter(),
                                s.getUnit(), s.getMinimumValue(), s.getMaximumValue(),
                                s.isMandatory(), s.getTestMethodReference(), s.getNotes()))
                        .toList()
                : List.of();

        return new PackageTestContextResponse(
                toPackageResponse(pkg),
                pkg.getLotId(),
                product != null ? product.getProductName() : null,
                product != null ? product.getProductCode() : null,
                product != null ? product.getCategory() : null,
                lot != null ? lot.getUnit() : pkg.getUnit(),
                requirements
        );
    }

    private PackageResponse toPackageResponse(Package pkg) {
        return new PackageResponse(
                pkg.getPackageId(), pkg.getLotId(), pkg.getQuantity(), pkg.getUnit(),
                pkg.getPackageType(), pkg.getStatus(), pkg.getCurrentCustodianUuid(),
                pkg.getCurrentCustodianRole(), pkg.getQrId(), pkg.getNodalCenterId(), pkg.getRelayDestinationId(),
                pkg.getTestingStatus(),
                pkg.isQuarantined(), pkg.isRecalled(), pkg.getNotes(), pkg.getCreatedAt(),
                pkg.getDestinationManufacturerUuid(), pkg.getDestinationCity(),
                pkg.getAssignedSupplierUuid(), null, false);
    }

    private TestResultResponse toResponse(TestRecord record) {
        return new TestResultResponse(
                record.getTestRecordId(),
                record.getObjectType(),
                record.getObjectId(),
                record.getTestProfileId(),
                record.getTestDefinitionId(),
                record.getTesterUuid(),
                record.getMeasurementSource(),
                record.getMeasuredValue(),
                record.getUnit(),
                record.getResult(),
                record.getStandardName(),
                record.getMinThreshold(),
                record.getMaxThreshold(),
                record.isMandatory(),
                record.getTestedAt(),
                record.isAnomalyFlag()
        );
    }
}