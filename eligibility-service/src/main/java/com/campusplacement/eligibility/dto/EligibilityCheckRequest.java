package com.campusplacement.eligibility.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class EligibilityCheckRequest {

    @Valid
    @NotNull(message = "student is required")
    private StudentDto student;

    @Valid
    @NotNull(message = "drive is required")
    private DriveDto drive;

    private ContextDto context;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class StudentDto {
        @NotBlank(message = "student.branch is required")
        private String branch;

        @NotNull(message = "student.cgpa is required")
        @DecimalMin(value = "0.0", message = "student.cgpa cannot be negative")
        @DecimalMax(value = "10.0", message = "student.cgpa cannot exceed 10.0")
        private Double cgpa;

        @NotNull(message = "student.backlogs is required")
        @Min(value = 0, message = "student.backlogs cannot be negative")
        private Integer backlogs;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DriveDto {
        @NotEmpty(message = "drive.eligibleBranches must not be empty")
        private List<@NotBlank(message = "eligible branch must not be blank") String> eligibleBranches;

        @NotNull(message = "drive.minCGPA is required")
        @DecimalMin(value = "0.0", message = "drive.minCGPA cannot be negative")
        @DecimalMax(value = "10.0", message = "drive.minCGPA cannot exceed 10.0")
        private Double minCGPA;

        @NotNull(message = "drive.maxBacklogs is required")
        @Min(value = 0, message = "drive.maxBacklogs cannot be negative")
        private Integer maxBacklogs;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ContextDto {
        private String studentId;
        private String driveId;
    }
}
