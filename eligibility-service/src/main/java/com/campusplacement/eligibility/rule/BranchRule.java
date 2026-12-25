package com.campusplacement.eligibility.rule;

import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.Reason;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
@Order(1)
public class BranchRule implements EligibilityRule {

    public static final String CODE = "BRANCH_NOT_ELIGIBLE";

    @Override
    public Optional<Reason> evaluate(StudentDto student, DriveDto drive) {
        String studentBranch = student.getBranch() == null ? "" : student.getBranch().trim();
        boolean eligible = drive.getEligibleBranches().stream()
                .filter(b -> b != null)
                .anyMatch(b -> b.trim().equalsIgnoreCase(studentBranch));

        if (!eligible) {
            String message = String.format(
                    "Branch '%s' is not eligible. Eligible branches: %s",
                    student.getBranch(),
                    String.join(", ", drive.getEligibleBranches())
            );
            return Optional.of(new Reason(CODE, message));
        }

        return Optional.empty();
    }
}
