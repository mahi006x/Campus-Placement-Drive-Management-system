CREATE TABLE eligibility_audit (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(64) NULL,
    drive_id VARCHAR(64) NULL,
    eligible BOOLEAN NOT NULL,
    reason_codes VARCHAR(255) NOT NULL DEFAULT '',
    requested_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    duration_ms BIGINT NOT NULL,
    INDEX idx_audit_student (student_id),
    INDEX idx_audit_drive (drive_id),
    INDEX idx_audit_requested_at (requested_at)
);
