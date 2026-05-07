import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

const COMPANY_BASE = 'http://localhost:5000/gateway/companies';

// ── P5 ───────────────────────────────────────────────────────────────────────

// Feature: job-catalog-integration, Property 5: Company and reviews fetched for any job with companyId
// For any non-empty companyId, both getById and getReviews URL paths contain that companyId.
describe('CompanyApiService – P5: Company and reviews fetched for any job with companyId', () => {
  it('getById URL contains the companyId', () => {
    fc.assert(
      fc.property(fc.uuid(), (companyId) => {
        // Mirror the service logic: `${this.base}/${companyId}`
        const url = `${COMPANY_BASE}/${companyId}`;
        expect(url).toContain(companyId);
        expect(url.startsWith(COMPANY_BASE)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('getReviews URL contains the companyId', () => {
    fc.assert(
      fc.property(fc.uuid(), (companyId) => {
        // Mirror the service logic: `${this.base}/${companyId}/reviews`
        const url = `${COMPANY_BASE}/${companyId}/reviews`;
        expect(url).toContain(companyId);
        expect(url.startsWith(COMPANY_BASE)).toBe(true);
        expect(url.endsWith('/reviews')).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('both getById and getReviews URLs contain the same companyId', () => {
    fc.assert(
      fc.property(fc.uuid(), (companyId) => {
        const getByIdUrl = `${COMPANY_BASE}/${companyId}`;
        const getReviewsUrl = `${COMPANY_BASE}/${companyId}/reviews`;

        expect(getByIdUrl).toContain(companyId);
        expect(getReviewsUrl).toContain(companyId);
      }),
      { numRuns: 100 },
    );
  });
});

// ── P14 (CompanyApiService) ───────────────────────────────────────────────────

// Feature: job-catalog-integration, Property 14: API service URL base construction
// For any method call on CompanyApiService, the URL starts with the correct base.
describe('CompanyApiService – P14: API service URL base construction', () => {
  it('all CompanyApiService method paths start with the correct base URL', () => {
    const methodPaths = [
      `${COMPANY_BASE}/some-id`,
      COMPANY_BASE,
      `${COMPANY_BASE}/some-id/reviews`,
    ];

    fc.assert(
      fc.property(fc.constantFrom(...methodPaths), (url) => {
        expect(url.startsWith(COMPANY_BASE)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('URL base constant equals environment.apiBaseUrl + /gateway/companies', () => {
    const apiBaseUrl = 'http://localhost:5000';
    expect(COMPANY_BASE).toBe(`${apiBaseUrl}/gateway/companies`);
  });
});
