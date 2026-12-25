package com.campusplacement.eligibility.service;

import com.campusplacement.eligibility.dto.AuditEntryDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest;
import com.campusplacement.eligibility.dto.EligibilityCheckResponse;
import com.campusplacement.eligibility.dto.Reason;
import com.campusplacement.eligibility.model.EligibilityAudit;
import com.campusplacement.eligibility.repository.EligibilityAuditRepository;
import com.campusplacement.eligibility.rule.EligibilityRule;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class EligibilityService {

    public static final int DEFAULT_AUDIT_LIMIT = 50;
    public static final int MAX_AUDIT_LIMIT = 100;

    private final List<EligibilityRule> rules;
    private final EligibilityAuditRepository auditRepository;

    public EligibilityCheckResponse check(EligibilityCheckRequest request) {
        long startNanos = System.nanoTime();
        List<Reason> reasons = new ArrayList<>();

        for (EligibilityRule rule : rules) {
            rule.evaluate(request.getStudent(), request.getDrive())
                    .ifPresent(reasons::add);
        }

        boolean eligible = reasons.isEmpty();
        long durationMs = Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);

        String studentId = request.getContext() != null ? request.getContext().getStudentId() : null;
        String driveId = request.getContext() != null ? request.getContext().getDriveId() : null;
        String reasonCodes = reasons.stream()
                .map(Reason::getCode)
                .collect(Collectors.joining(","));

        recordAuditSafely(studentId, driveId, eligible, reasonCodes, durationMs);
        return new EligibilityCheckResponse(eligible, reasons);
    }

    private void recordAuditSafely(
            String studentId,
            String driveId,
            boolean eligible,
            String reasonCodes,
            long durationMs
    ) {
        try {
            EligibilityAudit entry = EligibilityAudit.builder()
                    .studentId(studentId)
                    .driveId(driveId)
                    .eligible(eligible)
                    .reasonCodes(reasonCodes == null ? "" : reasonCodes)
                    .requestedAt(Instant.now())
                    .durationMs(durationMs)
                    .build();
            auditRepository.save(entry);
        } catch (Exception ex) {
            // Audit persistence must never block or fail an eligibility decision
            log.error("Failed to persist eligibility audit row: {}", ex.getMessage());
        }
    }

    public List<AuditEntryDto> getAuditEntries(String studentId, String driveId, Integer limit) {
        String cleanStudent = (studentId == null || studentId.isBlank()) ? null : studentId.trim();
        String cleanDrive = (driveId == null || driveId.isBlank()) ? null : driveId.trim();
        int safeLimit = limit == null ? DEFAULT_AUDIT_LIMIT : Math.max(1, Math.min(limit, MAX_AUDIT_LIMIT));

        return auditRepository.findFiltered(cleanStudent, cleanDrive, PageRequest.of(0, safeLimit)).stream()
                .map(entry -> new AuditEntryDto(
                        entry.getId(),
                        entry.getStudentId(),
                        entry.getDriveId(),
                        entry.isEligible(),
                        splitCodes(entry.getReasonCodes()),
                        entry.getRequestedAt(),
                        entry.getDurationMs()
                ))
                .collect(Collectors.toList());
    }

    private List<String> splitCodes(String codes) {
        if (codes == null || codes.isBlank()) {
            return Collections.emptyList();
        }
        return Arrays.stream(codes.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toList());
    }
}
