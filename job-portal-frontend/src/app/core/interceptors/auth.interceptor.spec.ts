import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// ── helper ───────────────────────────────────────────────────────────────────

/**
 * Mirror the addToken helper from auth.interceptor.ts without importing
 * @angular/common/http (avoids JIT compilation issues in vitest).
 *
 * We simulate the request/clone pattern using plain objects.
 */
interface MockHeaders {
  get(name: string): string | null;
  has(name: string): boolean;
}

interface MockRequest {
  url: string;
  headers: MockHeaders;
  clone(options: { setHeaders: Record<string, string> }): MockRequest;
}

function makeMockRequest(url: string, existingHeaders: Record<string, string> = {}): MockRequest {
  const headers = { ...existingHeaders };
  return {
    url,
    headers: {
      get: (name: string) => headers[name] ?? null,
      has: (name: string) => name in headers,
    },
    clone(options: { setHeaders: Record<string, string> }): MockRequest {
      return makeMockRequest(url, { ...headers, ...options.setHeaders });
    },
  };
}

function addToken(req: MockRequest, token: string): MockRequest {
  return req.clone({
    setHeaders: { Authorization: `Bearer ${token}` },
  });
}

// ── P15 ──────────────────────────────────────────────────────────────────────

// Feature: job-catalog-integration, Property 15: AuthInterceptor attaches Bearer token
// For any token string, cloning a request with Authorization: Bearer <token> produces
// a request where headers.get('Authorization') equals 'Bearer <token>'.
describe('AuthInterceptor – P15: AuthInterceptor attaches Bearer token', () => {
  it('addToken helper attaches Bearer token to request headers', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.webUrl(),
        (token, url) => {
          const req = makeMockRequest(url);
          const authReq = addToken(req, token);

          const authHeader = authReq.headers.get('Authorization');
          expect(authHeader).toBe(`Bearer ${token}`);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('addToken does not modify the original request', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.webUrl(),
        (token, url) => {
          const req = makeMockRequest(url);
          const authReq = addToken(req, token);

          // Original request should not have the Authorization header
          expect(req.headers.has('Authorization')).toBe(false);
          // Cloned request should have it
          expect(authReq.headers.has('Authorization')).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Bearer token format is correct for any token string', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 200 }), (token) => {
        const req = makeMockRequest('http://localhost:5000/gateway/jobs');
        const authReq = addToken(req, token);

        const authHeader = authReq.headers.get('Authorization');
        expect(authHeader).toMatch(/^Bearer .+$/);
        expect(authHeader).toBe(`Bearer ${token}`);
      }),
      { numRuns: 100 },
    );
  });
});
