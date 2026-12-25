package com.campusplacement.eligibility;

import com.campusplacement.eligibility.dto.EligibilityCheckRequest;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.DriveDto;
import com.campusplacement.eligibility.dto.EligibilityCheckRequest.StudentDto;
import com.campusplacement.eligibility.dto.EligibilityCheckResponse;
import com.campusplacement.eligibility.dto.Reason;
import com.campusplacement.eligibility.repository.EligibilityAuditRepository;
import com.campusplacement.eligibility.rule.BranchRule;
import com.campusplacement.eligibility.rule.MaxBacklogsRule;
import com.campusplacement.eligibility.rule.MinCgpaRule;
import com.campusplacement.eligibility.service.EligibilityService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ParityContractTest {

    @Test
    void matchesSharedParityContractCases() throws Exception {
        EligibilityAuditRepository mockRepo = Mockito.mock(EligibilityAuditRepository.class);
        EligibilityService service = new EligibilityService(
                List.of(new BranchRule(), new MinCgpaRule(), new MaxBacklogsRule()),
                mockRepo
        );

        Path contractPath = Path.of("..", "contracts", "eligibility-cases.json");
        ObjectMapper mapper = new ObjectMapper();
        JsonNode cases = mapper.readTree(Files.readString(contractPath));

        for (JsonNode tc : cases) {
            String id = tc.get("id").asText();
            JsonNode studentNode = tc.get("student");
            JsonNode driveNode = tc.get("drive");
            JsonNode expectedNode = tc.get("expected");

            List<String> branches = new ArrayList<>();
            driveNode.get("eligibleBranches").forEach(b -> branches.add(b.asText()));

            EligibilityCheckRequest req = new EligibilityCheckRequest(
                    new StudentDto(
                            studentNode.get("branch").asText(),
                            studentNode.get("cgpa").asDouble(),
                            studentNode.get("backlogs").asInt()
                    ),
                    new DriveDto(
                            branches,
                            driveNode.get("minCGPA").asDouble(),
                            driveNode.get("maxBacklogs").asInt()
                    ),
                    null
            );

            EligibilityCheckResponse actual = service.check(req);
            boolean expectedEligible = expectedNode.get("eligible").asBoolean();
            List<String> expectedCodes = new ArrayList<>();
            expectedNode.get("reasonCodes").forEach(c -> expectedCodes.add(c.asText()));

            assertEquals(expectedEligible, actual.isEligible(), "eligible mismatch for " + id);
            assertEquals(
                    expectedCodes,
                    actual.getReasons().stream().map(Reason::getCode).toList(),
                    "reasonCodes mismatch for " + id
            );

            if (expectedNode.has("expectedMessages")) {
                List<String> expectedMessages = new ArrayList<>();
                expectedNode.get("expectedMessages").forEach(m -> expectedMessages.add(m.asText()));
                assertEquals(
                        expectedMessages,
                        actual.getReasons().stream().map(Reason::getMessage).toList(),
                        "messages mismatch for " + id
                );
            }
        }
    }
}
