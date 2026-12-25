/**
 * Centralized utility to verify if a student is eligible for a placement drive.
 * @param {Object} student - The student user data (branch, cgpa, backlogs).
 * @param {Object} drive - The drive data (eligibleBranches, minCGPA, maxBacklogs).
 * @returns {Object} - Object containing `eligible` (boolean) and optionally `reason` (string).
 */
function checkEligibility(student, drive) {
  if (!student || !drive) {
    return { eligible: false, reason: 'Invalid student or drive data provided' };
  }

  // Branch check
  const isBranchEligible = drive.eligibleBranches.some(
    (branch) => branch.toLowerCase() === student.branch.toLowerCase()
  );
  if (!isBranchEligible) {
    return {
      eligible: false,
      reason: `Branch '${student.branch}' is not eligible. Eligible branches: ${drive.eligibleBranches.join(', ')}`,
    };
  }

  // CGPA check
  if (student.cgpa < drive.minCGPA) {
    return {
      eligible: false,
      reason: `CGPA is below the minimum requirement. Required: ${drive.minCGPA.toFixed(2)}, Your CGPA: ${student.cgpa.toFixed(2)}`,
    };
  }

  // Backlogs check
  if (student.backlogs > drive.maxBacklogs) {
    return {
      eligible: false,
      reason: `Backlogs exceed maximum allowance. Allowed: ${drive.maxBacklogs}, Your backlogs: ${student.backlogs}`,
    };
  }

  return { eligible: true };
}

/**
 * Evaluate every eligibility rule and return all failing reasons in the exact
 * same order and message format as the Spring Boot eligibility service.
 * @param {Object} student - The student user data (branch, cgpa, backlogs).
 * @param {Object} drive - The drive data (eligibleBranches, minCGPA, maxBacklogs).
 * @returns {{ eligible: boolean, reason?: string, reasons: string[], reasonCodes: string[] }}
 */
function checkEligibilityAll(student, drive) {
  if (!student || !drive) {
    const msg = 'Invalid student or drive data provided';
    return { eligible: false, reason: msg, reasons: [msg], reasonCodes: ['INVALID_DATA'] };
  }

  const reasons = [];
  const reasonCodes = [];

  // 1. Branch check (case-insensitive, trimmed)
  const studentBranch = typeof student.branch === 'string' ? student.branch.trim().toLowerCase() : '';
  const isBranchEligible = Array.isArray(drive.eligibleBranches) && drive.eligibleBranches.some(
    (branch) => typeof branch === 'string' && branch.trim().toLowerCase() === studentBranch
  );
  if (!isBranchEligible) {
    reasonCodes.push('BRANCH_NOT_ELIGIBLE');
    reasons.push(`Branch '${student.branch}' is not eligible. Eligible branches: ${drive.eligibleBranches.join(', ')}`);
  }

  // 2. CGPA check
  if (student.cgpa < drive.minCGPA) {
    reasonCodes.push('CGPA_BELOW_MIN');
    reasons.push(`CGPA is below the minimum requirement. Required: ${drive.minCGPA.toFixed(2)}, Your CGPA: ${student.cgpa.toFixed(2)}`);
  }

  // 3. Backlogs check
  if (student.backlogs > drive.maxBacklogs) {
    reasonCodes.push('BACKLOGS_EXCEED');
    reasons.push(`Backlogs exceed maximum allowance. Allowed: ${drive.maxBacklogs}, Your backlogs: ${student.backlogs}`);
  }

  if (reasons.length > 0) {
    return {
      eligible: false,
      reason: reasons[0],
      reasons,
      reasonCodes,
    };
  }

  return { eligible: true, reasons: [], reasonCodes: [] };
}

module.exports = { checkEligibility, checkEligibilityAll };
