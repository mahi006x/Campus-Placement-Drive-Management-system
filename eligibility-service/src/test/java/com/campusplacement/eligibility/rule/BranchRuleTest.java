package com.campusplacement.eligibility.rule;

import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.Reason;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BranchRuleTest {

    private final BranchRule rule = new BranchRule();

    @Test
    void passesWhenBranchMatchesExactly() {
        StudentDto student = new StudentDto("CSE", 8.5, 0);
        DriveDto drive = new DriveDto(List.of("CSE", "ECE"), 7.0, 0);
        assertTrue(rule.evaluate(student, drive).isEmpty());
    }

    @Test
    void passesCaseInsensitiveAndTrimmed() {
        StudentDto student = new StudentDto("  ece  ", 8.0, 0);
        DriveDto drive = new DriveDto(List.of("CSE", " ECE "), 7.0, 0);
        assertTrue(rule.evaluate(student, drive).isEmpty());
    }

    @Test
    void failsWithExactMessageWhenBranchNotEligible() {
        StudentDto student = new StudentDto("CIVIL", 8.0, 0);
        DriveDto drive = new DriveDto(List.of("CSE", "ECE"), 7.0, 0);
        Optional<Reason> result = rule.evaluate(student, drive);
        assertTrue(result.isPresent());
        assertEquals(BranchRule.CODE, result.get().getCode());
        assertEquals("Branch 'CIVIL' is not eligible. Eligible branches: CSE, ECE", result.get().getMessage());
    }
}
