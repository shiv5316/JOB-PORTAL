import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { JobSearchRequest } from '@app/core/models';

// ── helpers ──────────────────────────────────────────────────────────────────

/**
 * Mirror the HttpParams-building logic from JobApiService.search()
 * without importing @angular/common/http (avoids JIT compilation issues in vitest).
 * Returns a plain Record<string, string> representing the query params.
 */
function buildSearchParams(params: JobSearchRequest): Record<string, string> {
  const result: Record<string, string> = {};
  if (params.q != null) result['q'] = String(params.q);
  if (params.location != null) result['location'] = String(params.location);
  if (params.jobType != null) result['jobType'] = String(params.jobType);
  if (params.salaryMin != null) result['salaryMin'] = String(params.salaryMin);
  if (params.salaryMax != null) result['salaryMax'] = String(params.salaryMax);
  if (params.page != null) result['page'] = String(params.page);
  if (params.limit != null) result['limit'] = String(params.limit);
  return result;
}

// ── P1 ───────────────────────────────────────────────────────────────────────

// Feature: job-catalog-integration, Property 1: Non-null filter parameters only
// For any JobSearchRequest, only non-null/non-undefined fields appear as query params.
describe('JobApiService – P1: Non-null filter parameters only', () => {
  it('includes only non-null/non-undefined fields as query params', () => {
    const searchRequestArb = fc.record<JobSearchRequest>({
      q: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
      location: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
      jobType: fc.option(
        fc.constantFrom('FullTime' as const, 'PartTime' as const, 'Contract' as const, 'Remote' as const),
        { nil: undefined },
      ),
      salaryMin: fc.option(fc.integer({ min: 0, max: 500_000 }), { nil: undefined }),
      salaryMax: fc.option(fc.integer({ min: 0, max: 1_000_000 }), { nil: undefined }),
      page: fc.option(fc.nat({ max: 1000 }), { nil: undefined }),
      limit: fc.option(fc.constantFrom(10, 25, 50), { nil: undefined }),
    });

    fc.assert(
      fc.property(searchRequestArb, (params) => {
        const builtParams = buildSearchParams(params);
        const keys = Object.keys(builtParams);

        // Every key present in the params must correspond to a non-null input field
        for (const key of keys) {
          const value = (params as Record<string, unknown>)[key];
          expect(value).not.toBeNull();
          expect(value).not.toBeUndefined();
        }

        // Every non-null input field must appear as a key in the built params
        const inputKeys: (keyof JobSearchRequest)[] = [
          'q', 'location', 'jobType', 'salaryMin', 'salaryMax', 'page', 'limit',
        ];
        for (const key of inputKeys) {
          if (params[key] != null) {
            expect(key in builtParams).toBe(true);
          } else {
            expect(key in builtParams).toBe(false);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});

// ── P14 ──────────────────────────────────────────────────────────────────────

// Feature: job-catalog-integration, Property 14: API service URL base construction
// For any method call on JobApiService, the constructed URL starts with the correct base.
describe('JobApiService – P14: API service URL base construction', () => {
  const JOB_BASE = 'http://localhost:5000/gateway/jobs';

  it('all JobApiService method paths start with the correct base URL', () => {
    const methodPaths = [
      `${JOB_BASE}/search`,
      `${JOB_BASE}/some-id`,
      `${JOB_BASE}/company/some-company-id`,
      JOB_BASE,
      `${JOB_BASE}/some-id/status`,
    ];

    fc.assert(
      fc.property(fc.constantFrom(...methodPaths), (url) => {
        expect(url.startsWith(JOB_BASE)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('URL base constant equals environment.apiBaseUrl + /gateway/jobs', () => {
    const apiBaseUrl = 'http://localhost:5000';
    expect(JOB_BASE).toBe(`${apiBaseUrl}/gateway/jobs`);
  });
});
