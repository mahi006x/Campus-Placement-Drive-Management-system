# Eligibility Microservice (`eligibility-service/`)

A Spring Boot 3 / Java 17 microservice that evaluates placement drive eligibility rules and records an audit log in MySQL 8 (managed via Flyway).

## Endpoints

All `/api/v1/**` endpoints require header `X-Internal-Key` matching `INTERNAL_API_KEY` (constant-time check). `/actuator/health` is public with `show-details=never`. Swagger/OpenAPI (`/v3/api-docs`, `/swagger-ui`) is **disabled** outside the `dev` profile.

- `POST /api/v1/eligibility/check` — evaluates every rule and returns `{ eligible, reasons: [{ code, message }] }`.
- `GET /api/v1/eligibility/audit?studentId=&driveId=&limit=` — returns recent audit rows (max `limit` = 100).
- `GET /actuator/health` — liveness health check (no internal details).

## Environment variables

| Variable | Description | Default |
| --- | --- | --- |
| `SERVER_PORT` | HTTP port | `8081` (or `PORT` on Render) |
| `DB_URL` | JDBC URL for MySQL 8 | `jdbc:mysql://127.0.0.1:3306/eligibility_audit?...` |
| `DB_USER` | MySQL username | `eligibility` |
| `DB_PASSWORD` | MySQL password (never commit!) | *(empty)* |
| `INTERNAL_API_KEY` | Shared secret checked in `X-Internal-Key` | *(empty — rejects all `/api/v1/**`)* |

> **Free-tier cold starts:** On free-tier container hosts (e.g., Render 512 MB), the JVM uses `-XX:MaxRAMPercentage=70 -XX:+UseSerialGC` and is expected to cold start slowly (~30–60s). The Node backend uses a 2-second timeout and a 60-second circuit breaker to fall back seamlessly to local rules while the service wakes up.

## How to add a new rule

1. Create a new `@Component` implementing `EligibilityRule` in `com.campusplacement.eligibility.rule`, annotated with `@Order(4)` (next available order).
2. Return `Optional.of(new Reason("MY_RULE_CODE", "Human readable message"))` when the rule fails, or `Optional.empty()` when it passes.
3. Add the corresponding unit test class under `src/test/java/com/campusplacement/eligibility/rule/`.
4. Mirror the rule in `server/utils/eligibility.js` (`checkEligibilityAll`) and add cases to `contracts/eligibility-cases.json`.

### Worked example

```java
@Component
@Order(4)
public class MinExperienceRule implements EligibilityRule {
    public static final String CODE = "EXPERIENCE_BELOW_MIN";

    @Override
    public Optional<Reason> evaluate(StudentDto student, DriveDto drive) {
        if (student.getMonthsExperience() < drive.getMinMonthsExperience()) {
            return Optional.of(new Reason(CODE, "Insufficient prior experience"));
        }
        return Optional.empty();
    }
}
```
