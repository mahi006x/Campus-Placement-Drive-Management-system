package com.campusplacement.eligibility.controller;

import com.campusplacement.eligibility.config.InternalKeyFilter;
import com.campusplacement.eligibility.dto.EligibilityCheckResponse;
import com.campusplacement.eligibility.dto.Reason;
import com.campusplacement.eligibility.service.EligibilityService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(EligibilityController.class)
@Import(InternalKeyFilter.class)
@ActiveProfiles("test")
class EligibilityControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private EligibilityService eligibilityService;

    private static final String VALID_BODY = """
            {
              "student": { "branch": "CSE", "cgpa": 9.2, "backlogs": 0 },
              "drive": { "eligibleBranches": ["CSE", "ECE"], "minCGPA": 8.5, "maxBacklogs": 0 },
              "context": { "studentId": "s1", "driveId": "d1" }
            }
            """;

    @Test
    void returns200ForValidRequestWithInternalKey() throws Exception {
        when(eligibilityService.check(any()))
                .thenReturn(new EligibilityCheckResponse(true, List.of()));

        mockMvc.perform(post("/api/v1/eligibility/check")
                        .header("X-Internal-Key", "test-internal-key")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligible").value(true))
                .andExpect(jsonPath("$.reasons").isArray());
    }

    @Test
    void returns401WhenKeyIsMissing() throws Exception {
        mockMvc.perform(post("/api/v1/eligibility/check")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void returns401WhenKeyIsWrong() throws Exception {
        mockMvc.perform(post("/api/v1/eligibility/check")
                        .header("X-Internal-Key", "wrong-key")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void returns400ForInvalidPayload() throws Exception {
        String invalidBody = """
                {
                  "student": { "branch": "", "cgpa": 11.5, "backlogs": -1 },
                  "drive": { "eligibleBranches": [], "minCGPA": 8.5, "maxBacklogs": 0 }
                }
                """;

        mockMvc.perform(post("/api/v1/eligibility/check")
                        .header("X-Internal-Key", "test-internal-key")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.errors").isMap());
    }

    @Test
    void auditEndpointRequiresInternalKeyAndReturns200() throws Exception {
        when(eligibilityService.getAuditEntries(any(), any(), any())).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/eligibility/audit"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/eligibility/audit")
                        .header("X-Internal-Key", "test-internal-key"))
                .andExpect(status().isOk());
    }
}
