package com.campusplacement.eligibility.rule;

import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.Reason;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
@Order(3)
public class MaxBacklogsRule implements EligibilityRule {

    public static final String CODE = "BACKLOGS_EXCEED";

    @Override
    public Optional<Reason> evaluate(StudentDto student, DriveDto drive) {
        if (student.getBacklogs() > drive.getMaxBacklogs()) {
            String message = String.format(
                    "Backlogs exceed maximum allowance. Allowed: %d, Your backlogs: %d",
                    drive.getMaxBacklogs(),
                    student.getBacklogs()
            );
            return Optional.of(new Reason(CODE, message));
        }

        return Optional.empty();
    }
}
