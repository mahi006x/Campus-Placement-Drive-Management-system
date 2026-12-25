package com.campusplacement.eligibility.service;

import com.campusplacement.eligibility.dto.AuditEntryDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.ContextDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.EligibilityCheckResponse;
import com.campusplacement.eligibility.dto.Reason;
import com.campusplacement.eligibility.model.EligibilityAudit;
import com.campusplacement.eligibility.repository.EligibilityAuditRepository;
import com.campusplacement.eligibility.rule.BranchRule;
import com.campusplacement.eligibility.rule.MaxBacklogsRule;
import com.campusplacement.eligibility.rule.MinCgpaRule;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EligibilityServiceTest {

    @Mock
    private EligibilityAuditRepository auditRepository;

    private EligibilityService service;

    @BeforeEach
    void setUp() {
        service = new EligibilityService(
                List.of(new BranchRule(), new MinCgpaRule(), new MaxBacklogsRule()),
                auditRepository
        );
    }

    @Test
    void returnsEligibleWhenAllRulesPassAndPersistsAudit() {
        EligibilityCheckRequest req = new EligibilityCheckRequest(
                new StudentDto("CSE", 9.2, 0),
                new DriveDto(List.of("CSE", "ECE"), 8.5, 0),
                new ContextDto("stu-1", "drv-1")
        );

        EligibilityCheckResponse res = service.check(req);

        assertTrue(res.isEligible());
        assertTrue(res.getReasons().isEmpty());

        ArgumentCaptor<EligibilityAudit> captor = ArgumentCaptor.forClass(EligibilityAudit.class);
        verify(auditRepository).save(captor.capture());
        assertEquals("stu-1", captor.getValue().getStudentId());
        assertEquals("drv-1", captor.getValue().getDriveId());
        assertTrue(captor.getValue().isEligible());
        assertEquals("", captor.getValue().getReasonCodes());
    }

    @Test
    void aggregatesAllFailingReasonsInOrder() {
        EligibilityCheckRequest req = new EligibilityCheckRequest(
                new StudentDto("CIVIL", 5.8, 3),
                new DriveDto(List.of("CSE", "ECE"), 8.5, 0),
                new ContextDto("kabir", "google")
        );

        EligibilityCheckResponse res = service.check(req);

        assertFalse(res.isEligible());
        assertEquals(
                List.of("BRANCH_NOT_ELIGIBLE", "CGPA_BELOW_MIN", "BACKLOGS_EXCEED"),
                res.getReasons().stream().map(Reason::getCode).toList()
        );
    }

    @Test
    void singleRuleFailureStillReturnsDecision() {
        EligibilityCheckRequest req = new EligibilityCheckRequest(
                new StudentDto("CSE", 7.0, 0),
                new DriveDto(List.of("CSE"), 8.0, 0),
                null
        );

        EligibilityCheckResponse res = service.check(req);

        assertFalse(res.isEligible());
        assertEquals(1, res.getReasons().size());
        assertEquals("CGPA_BELOW_MIN", res.getReasons().get(0).getCode());
    }

    @Test
    void auditFailureDoesNotBreakEligibilityCheck() {
        when(auditRepository.save(any(EligibilityAudit.class)))
                .thenThrow(new RuntimeException("Simulated DB failure"));

        EligibilityCheckRequest req = new EligibilityCheckRequest(
                new StudentDto("CSE", 9.0, 0),
                new DriveDto(List.of("CSE"), 8.5, 0),
                new ContextDto("stu-1", "drv-1")
        );

        EligibilityCheckResponse res = service.check(req);
        assertTrue(res.isEligible());
        assertTrue(res.getReasons().isEmpty());
    }

    @Test
    void getAuditEntriesCapsLimitAndSplitsReasonCodes() {
        EligibilityAudit entry = EligibilityAudit.builder()
                .id(10L)
                .studentId("stu-1")
                .driveId("drv-1")
                .eligible(false)
                .reasonCodes("BRANCH_NOT_ELIGIBLE,CGPA_BELOW_MIN")
                .requestedAt(Instant.now())
                .durationMs(2L)
                .build();

        when(auditRepository.findFiltered(isNull(), isNull(), any(Pageable.class)))
                .thenReturn(List.of(entry));

        List<AuditEntryDto> list = service.getAuditEntries("  ", null, 500);
        assertEquals(1, list.size());
        assertEquals(List.of("BRANCH_NOT_ELIGIBLE", "CGPA_BELOW_MIN"), list.get(0).getReasonCodes());
    }
}
