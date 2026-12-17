package com.agro.trace.testing.service;

import com.agro.trace.notifications.service.NotificationProvider;
import com.agro.trace.testing.domain.TestRequest;
import com.agro.trace.testing.repository.TestRequestRepository;
import com.agro.trace.users.domain.UserType;
import com.agro.trace.users.repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

/**
 * The work-order behind the testing queue.
 *
 * <p>A package arriving at a nodal centre opens a PENDING request; the bench
 * completes it when it records a verdict. The queue reads these rows instead
 * of guessing from package state, and the bench is told by email when work
 * arrives.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class TestRequestService {

    public static final String PENDING = "PENDING";
    public static final String COMPLETED = "COMPLETED";

    private final TestRequestRepository repository;
    private final UserRepository userRepository;
    private final NotificationProvider notificationProvider;

    @Transactional
    public void request(String packageId, String nodalCenterId, String requestedBy) {
        if (packageId == null) return;
        if (repository.findFirstByPackageIdAndStatusOrderByRequestedAtDesc(packageId, PENDING).isPresent()) {
            return;
        }
        TestRequest request = new TestRequest();
        request.setPackageId(packageId);
        request.setNodalCenterId(nodalCenterId);
        request.setRequestedBy(requestedBy);
        repository.save(request);
        notifyBench(packageId, nodalCenterId);
    }

    private void notifyBench(String packageId, String nodalCenterId) {
        try {
            var testers = userRepository.findByUserType(UserType.TESTING_AGENT);
            for (var tester : testers) {
                if (tester.getEmail() == null || tester.getEmail().isBlank()) continue;
                if (nodalCenterId != null && tester.getBaseCenterId() != null
                        && !nodalCenterId.equals(tester.getBaseCenterId())) {
                    continue;
                }
                notificationProvider.sendEmail(
                        tester.getEmail(),
                        "AgriSafe: package " + packageId + " is waiting at the testing bench",
                        "Package " + packageId + " arrived at "
                                + (nodalCenterId != null ? nodalCenterId : "a nodal centre")
                                + " and is waiting for quality testing.\n\n"
                                + "Open the testing queue in AgriSafe to record the measurements.");
            }
        } catch (Exception e) {
            // Email must never block a package from being recorded.
            log.warn("Could not notify the testing bench about {}: {}", packageId, e.getMessage());
        }
    }

    @Transactional
    public void complete(String packageId, String testerUuid) {
        for (TestRequest request : repository.findByPackageIdAndStatus(packageId, PENDING)) {
            request.setStatus(COMPLETED);
            request.setCompletedAt(Instant.now());
            request.setCompletedBy(testerUuid);
            repository.save(request);
        }
    }

    public List<TestRequest> pending() {
        return repository.findByStatusOrderByRequestedAtAsc(PENDING);
    }
}
