package com.campusplacement.eligibility.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AuditEntryDto {
    private Long id;
    private String studentId;
    private String driveId;
    private boolean eligible;
    private List<String> reasonCodes;
    private Instant requestedAt;
    private long durationMs;
}
