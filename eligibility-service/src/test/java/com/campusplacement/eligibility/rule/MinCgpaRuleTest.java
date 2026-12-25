package com.campusplacement.eligibility.rule;

import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.Reason;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MinCgpaRuleTest {

    private final MinCgpaRule rule = new MinCgpaRule();

    @Test
    void passesWhenCgpaAboveMinimum() {
        StudentDto student = new StudentDto("CSE", 9.0, 0);
        DriveDto drive = new DriveDto(List.of("CSE"), 8.5, 0);
        assertTrue(rule.evaluate(student, drive).isEmpty());
    }

    @Test
    void passesWhenCgpaEqualsMinimum() {
        StudentDto student = new StudentDto("CSE", 8.5, 0);
        DriveDto drive = new DriveDto(List.of("CSE"), 8.5, 0);
        assertTrue(rule.evaluate(student, drive).isEmpty());
    }

    @Test
    void failsWithFormattedMessageWhenBelowMinimum() {
        StudentDto student = new StudentDto("CSE", 7.125, 0);
        DriveDto drive = new DriveDto(List.of("CSE"), 8.125, 0);
        Optional<Reason> result = rule.evaluate(student, drive);
        assertTrue(result.isPresent());
        assertEquals(MinCgpaRule.CODE, result.get().getCode());
        assertEquals(
                "CGPA is below the minimum requirement. Required: 8.13, Your CGPA: 7.13",
                result.get().getMessage()
        );
    }
}
