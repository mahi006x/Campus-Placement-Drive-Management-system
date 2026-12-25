package com.campusplacement.eligibility.rule;

import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.Reason;

import java.util.Optional;

public interface EligibilityRule {
    Optional<Reason> evaluate(StudentDto student, DriveDto drive);
}
