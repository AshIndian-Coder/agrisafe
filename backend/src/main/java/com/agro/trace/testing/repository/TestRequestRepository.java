package com.agro.trace.testing.repository;

import com.agro.trace.testing.domain.TestRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TestRequestRepository extends JpaRepository<TestRequest, Long> {
    List<TestRequest> findByStatusOrderByRequestedAtAsc(String status);
    List<TestRequest> findByPackageIdAndStatus(String packageId, String status);
    Optional<TestRequest> findFirstByPackageIdAndStatusOrderByRequestedAtDesc(String packageId, String status);
}
