const fs = require('fs');
const path = require('path');
const { checkEligibility, checkEligibilityAll } = require('../utils/eligibility');

const casesPath = path.join(__dirname, '..', '..', 'contracts', 'eligibility-cases.json');
const cases = JSON.parse(fs.readFileSync(casesPath, 'utf8'));

describe('eligibility parity contract (local util vs shared cases)', () => {
  test.each(cases)('$id', ({ student, drive, expected }) => {
    const all = checkEligibilityAll(student, drive);
    expect(all.eligible).toBe(expected.eligible);
    expect(all.reasonCodes).toEqual(expected.reasonCodes);

    if (expected.expectedMessages) {
      expect(all.reasons).toEqual(expected.expectedMessages);
    }

    // Legacy single-reason checkEligibility stays unchanged (does not trim whitespace)
    if (student.branch === student.branch.trim()) {
      const single = checkEligibility(student, drive);
      expect(single.eligible).toBe(expected.eligible);
      if (!expected.eligible) {
        expect(single.reason).toBe(all.reasons[0]);
      }
    }
  });
});
