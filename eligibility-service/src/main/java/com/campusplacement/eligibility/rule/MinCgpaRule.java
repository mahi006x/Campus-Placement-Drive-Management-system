package com.campusplacement.eligibility.rule;

import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.Reason;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;

@Component
@Order(2)
public class MinCgpaRule implements EligibilityRule {

    public static final String CODE = "CGPA_BELOW_MIN";

    private static String formatTwoDecimals(double value) {
        return BigDecimal.valueOf(value)
                .setScale(2, RoundingMode.HALF_UP)
                .toPlainString();
    }

    @Override
    public Optional<Reason> evaluate(StudentDto student, DriveDto drive) {
        if (student.getCgpa() < drive.getMinCGPA()) {
            String message = String.format(
                    "CGPA is below the minimum requirement. Required: %s, Your CGPA: %s",
                    formatTwoDecimals(drive.getMinCGPA()),
                    formatTwoDecimals(student.getCgpa())
            );
            return Optional.of(new Reason(CODE, message));
        }

        return Optional.empty();
    }
}
