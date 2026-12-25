package com.campusplacement.eligibility.repository;

import com.campusplacement.eligibility.model.EligibilityAudit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class EligibilityAuditRepositoryTest {

    @Autowired
    private EligibilityAuditRepository repository;

    @Test
    void savesAndFiltersAuditEntriesByStudentAndDrive() {
        repository.save(EligibilityAudit.builder()
                .studentId("s1")
                .driveId("d1")
                .eligible(true)
                .reasonCodes("")
                .requestedAt(Instant.now())
                .durationMs(1L)
                .build());

        repository.save(EligibilityAudit.builder()
                .studentId("s2")
                .driveId("d1")
                .eligible(false)
                .reasonCodes("CGPA_BELOW_MIN")
                .requestedAt(Instant.now())
                .durationMs(2L)
                .build());

        List<EligibilityAudit> forDrive = repository.findFiltered(null, "d1", PageRequest.of(0, 10));
        assertEquals(2, forDrive.size());

        List<EligibilityAudit> forS2 = repository.findFiltered("s2", "d1", PageRequest.of(0, 10));
        assertEquals(1, forS2.size());
        assertEquals("CGPA_BELOW_MIN", forS2.get(0).getReasonCodes());
    }
}
