package com.campusplacement.eligibility.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Table(name = "eligibility_audit")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EligibilityAudit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "student_id", length = 64)
    private String studentId;

    @Column(name = "drive_id", length = 64)
    private String driveId;

    @Column(name = "eligible", nullable = false)
    private boolean eligible;

    @Column(name = "reason_codes", nullable = false, length = 255)
    private String reasonCodes;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "duration_ms", nullable = false)
    private long durationMs;
}
