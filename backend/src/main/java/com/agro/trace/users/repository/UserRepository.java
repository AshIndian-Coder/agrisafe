package com.agro.trace.users.repository;

import com.agro.trace.users.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUuid(String uuid);

    Optional<User> findByAadhaarReference(String aadhaarReference);

    Optional<User> findByPfReference(String pfReference);

    Optional<User> findByEmployeeId(String employeeId);

    Optional<User> findByGstNumber(String gstNumber);

    Optional<User> findByMobileNumber(String mobileNumber);

    boolean existsByAadhaarReference(String aadhaarReference);

    boolean existsByPfReference(String pfReference);

    boolean existsByEmployeeId(String employeeId);

    boolean existsByGstNumber(String gstNumber);

    boolean existsByPanNumber(String panNumber);

    @Query("SELECT u FROM User u WHERE u.aadhaarReference = :ref OR u.pfReference = :ref OR u.employeeId = :ref OR u.mobileNumber = :ref")
    Optional<User> findByIdentity(@Param("ref") String identityRef);

    Optional<User> findByEmail(String email);

    java.util.List<User> findByUserType(com.agro.trace.users.domain.UserType userType);

    boolean existsByEmail(String email);

    @Query("SELECT u FROM User u JOIN FETCH u.roles WHERE u.uuid = :uuid")
    Optional<User> findByUuidWithRoles(@Param("uuid") String uuid);

    // ── Atomic PIN-attempt bookkeeping ────────────────────────────────────
    // Login bookkeeping must NOT load-modify-save the entity: BaseEntity's
    // @Version makes concurrent logins of the same account fail with
    // StaleStateException (HTTP 500) under load. Bulk updates are atomic in
    // the database and bypass optimistic-lock conflicts entirely.

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.pinAttempts = u.pinAttempts + 1 WHERE u.uuid = :uuid")
    int incrementPinAttempts(@Param("uuid") String uuid);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.pinLockedUntil = :until WHERE u.uuid = :uuid")
    int updatePinLockedUntil(@Param("uuid") String uuid, @Param("until") Instant until);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.pinAttempts = 0, u.pinLockedUntil = null, u.lastLoginAt = :now WHERE u.uuid = :uuid")
    int recordSuccessfulLogin(@Param("uuid") String uuid, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.pinAttempts = 0, u.pinLockedUntil = null WHERE u.uuid = :uuid")
    int clearPinLockout(@Param("uuid") String uuid);
}