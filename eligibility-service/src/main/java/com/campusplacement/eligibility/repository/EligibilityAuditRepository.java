package com.campusplacement.eligibility.repository;

import com.campusplacement.eligibility.model.EligibilityAudit;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface EligibilityAuditRepository extends JpaRepository<EligibilityAudit, Long> {

    @Query("""
            SELECT a FROM EligibilityAudit a
            WHERE (:studentId IS NULL OR a.studentId = :studentId)
              AND (:driveId IS NULL OR a.driveId = :driveId)
            ORDER BY a.requestedAt DESC, a.id DESC
            """)
    List<EligibilityAudit> findFiltered(
            @Param("studentId") String studentId,
            @Param("driveId") String driveId,
            Pageable pageable
    );
}
