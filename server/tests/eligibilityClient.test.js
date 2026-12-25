const {
  CIRCUIT_OPEN_MS,
  checkEligibility,
  resetCircuitBreaker,
} = require('../services/eligibilityClient');

const student = { _id: 's1', branch: 'CIVIL', cgpa: 5.8, backlogs: 3 };
const drive = { _id: 'd1', eligibleBranches: ['CSE', 'ECE'], minCGPA: 8.5, maxBacklogs: 0 };

describe('services/eligibilityClient', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    resetCircuitBreaker();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test('uses local checkEligibilityAll directly when env vars are unset', async () => {
    delete process.env.ELIGIBILITY_SERVICE_URL;
    delete process.env.INTERNAL_API_KEY;
    global.fetch = jest.fn();

    const res = await checkEligibility(student, drive);
    expect(res.source).toBe('local');
    expect(res.eligible).toBe(false);
    expect(res.reasons).toHaveLength(3);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('calls remote microservice and maps reasons when configured', async () => {
    process.env.ELIGIBILITY_SERVICE_URL = 'http://localhost:8081';
    process.env.INTERNAL_API_KEY = 'secret-key';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        eligible: false,
        reasons: [
          { code: 'BRANCH_NOT_ELIGIBLE', message: 'Branch msg' },
          { code: 'CGPA_BELOW_MIN', message: 'CGPA msg' },
        ],
      }),
    });

    const res = await checkEligibility(student, drive);
    expect(res.source).toBe('service');
    expect(res.eligible).toBe(false);
    expect(res.reason).toBe('Branch msg');
    expect(res.reasons).toEqual(['Branch msg', 'CGPA msg']);
  });

  test('falls back on 5xx, logs warning with status, and opens circuit breaker for 60s', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-25T00:00:00Z'));
    process.env.ELIGIBILITY_SERVICE_URL = 'http://localhost:8081';
    process.env.INTERNAL_API_KEY = 'secret-key';

    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 });

    const first = await checkEligibility(student, drive);
    expect(first.source).toBe('local');
    expect(first.reasons).toHaveLength(3);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('503'));

    // Second call within 60s skips network completely
    const second = await checkEligibility(student, drive);
    expect(second.source).toBe('local');
    expect(global.fetch).toHaveBeenCalledTimes(1);

    // After 60s, circuit breaker closes and tries the service again
    jest.advanceTimersByTime(CIRCUIT_OPEN_MS + 10);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ eligible: true, reasons: [] }),
    });

    const third = await checkEligibility(student, drive);
    expect(third.source).toBe('service');
    expect(third.eligible).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('logs warning with HTTP 401 on wrong internal key and falls back to local rules', async () => {
    process.env.ELIGIBILITY_SERVICE_URL = 'http://localhost:8081';
    process.env.INTERNAL_API_KEY = 'wrong-key';
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 401 });

    const res = await checkEligibility(student, drive);
    expect(res.source).toBe('local');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('401'));
  });

  test('falls back to local rules on timeout/abort error', async () => {
    process.env.ELIGIBILITY_SERVICE_URL = 'http://localhost:8081';
    process.env.INTERNAL_API_KEY = 'secret-key';
    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    global.fetch = jest.fn().mockRejectedValue(abortErr);

    const res = await checkEligibility(student, drive);
    expect(res.source).toBe('local');
    expect(res.reasons).toHaveLength(3);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('timeout'));
  });
});
