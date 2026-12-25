const { checkEligibilityAll } = require('../utils/eligibility');

const REQUEST_TIMEOUT_MS = 2000;
const CIRCUIT_OPEN_MS = 60 * 1000;

let circuitOpenUntil = 0;

function resetCircuitBreaker() {
  circuitOpenUntil = 0;
}

function openCircuitBreaker() {
  circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
}

function isCircuitOpen() {
  return Date.now() < circuitOpenUntil;
}

function getServiceConfig() {
  const url = (process.env.ELIGIBILITY_SERVICE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.INTERNAL_API_KEY || '').trim();
  return { url, apiKey };
}

/**
 * Evaluate student eligibility via the Spring Boot microservice when configured,
 * with a 2-second timeout, a 60-second circuit breaker, and automatic failover
 * to the local checkEligibilityAll() utility.
 * @param {Object} student
 * @param {Object} drive
 * @param {{ studentId?: string, driveId?: string }} [context]
 * @returns {Promise<{ eligible: boolean, reason?: string, reasons: string[], reasonCodes: string[], source: 'service'|'local' }>}
 */
async function checkEligibility(student, drive, context = {}) {
  const { url, apiKey } = getServiceConfig();

  if (!url || !apiKey) {
    return { ...checkEligibilityAll(student, drive), source: 'local' };
  }

  if (isCircuitOpen()) {
    return { ...checkEligibilityAll(student, drive), source: 'local' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${url}/api/v1/eligibility/check`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Key': apiKey,
      },
      body: JSON.stringify({
        student: {
          branch: student.branch,
          cgpa: student.cgpa,
          backlogs: student.backlogs,
        },
        drive: {
          eligibleBranches: drive.eligibleBranches,
          minCGPA: drive.minCGPA,
          maxBacklogs: drive.maxBacklogs,
        },
        context: {
          studentId: context.studentId || (student._id ? String(student._id) : undefined),
          driveId: context.driveId || (drive._id ? String(drive._id) : undefined),
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      openCircuitBreaker();
      console.warn(
        `Eligibility service returned HTTP ${response.status}; opening circuit breaker for 60s and falling back to local rules.`
      );
      return { ...checkEligibilityAll(student, drive), source: 'local' };
    }

    const payload = await response.json();
    const reasonsList = Array.isArray(payload.reasons) ? payload.reasons : [];
    const messages = reasonsList.map((item) => item.message);
    const codes = reasonsList.map((item) => item.code);

    return {
      eligible: Boolean(payload.eligible),
      reason: messages[0],
      reasons: messages,
      reasonCodes: codes,
      source: 'service',
    };
  } catch (error) {
    openCircuitBreaker();
    const reasonText = error.name === 'AbortError'
      ? `timeout after ${REQUEST_TIMEOUT_MS}ms`
      : error.message || 'network error';
    console.warn(
      `Eligibility service unavailable (${reasonText}); opening circuit breaker for 60s and falling back to local rules.`
    );
    return { ...checkEligibilityAll(student, drive), source: 'local' };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  REQUEST_TIMEOUT_MS,
  CIRCUIT_OPEN_MS,
  checkEligibility,
  resetCircuitBreaker,
};
