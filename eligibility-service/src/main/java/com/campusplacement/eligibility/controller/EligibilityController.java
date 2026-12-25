package com.campusplacement.eligibility.controller;

import com.campusplacement.eligibility.dto.AuditEntryDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest;
import com.campusplacement.eligibility.dto.EligibilityCheckResponse;
import com.campusplacement.eligibility.service.EligibilityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/eligibility")
@RequiredArgsConstructor
public class EligibilityController {

    private final EligibilityService eligibilityService;

    @PostMapping("/check")
    public EligibilityCheckResponse checkEligibility(@Valid @RequestBody EligibilityCheckRequest request) {
        return eligibilityService.check(request);
    }

    @GetMapping("/audit")
    public List<AuditEntryDto> getAuditLog(
            @RequestParam(required = false) String studentId,
            @RequestParam(required = false) String driveId,
            @RequestParam(required = false) Integer limit
    ) {
        return eligibilityService.getAuditEntries(studentId, driveId, limit);
    }
}
