package com.campusplacement.eligibility.rule;

import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.Reason;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MaxBacklogsRuleTest {

    private final MaxBacklogsRule rule = new MaxBacklogsRule();

    @Test
    void passesWhenBacklogsBelowMax() {
        StudentDto student = new StudentDto("CSE", 8.0, 0);
        DriveDto drive = new DriveDto(List.of("CSE"), 7.0, 2);
        assertTrue(rule.evaluate(student, drive).isEmpty());
    }

    @Test
    void passesWhenBacklogsEqualMax() {
        StudentDto student = new StudentDto("CSE", 8.0, 2);
        DriveDto drive = new DriveDto(List.of("CSE"), 7.0, 2);
        assertTrue(rule.evaluate(student, drive).isEmpty());
    }

    @Test
    void failsWithExactMessageWhenBacklogsExceedMax() {
        StudentDto student = new StudentDto("CSE", 8.0, 3);
        DriveDto drive = new DriveDto(List.of("CSE"), 7.0, 1);
        Optional<Reason> result = rule.evaluate(student, drive);
        assertTrue(result.isPresent());
        assertEquals(MaxBacklogsRule.CODE, result.get().getCode());
        assertEquals("Backlogs exceed maximum allowance. Allowed: 1, Your backlogs: 3", result.get().getMessage());
    }
}
