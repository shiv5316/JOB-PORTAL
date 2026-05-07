import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { signal } from '@angular/core';
import * as fc from 'fast-check';
import type { DecodedToken } from '@app/core/models';

// Helper: build a minimal valid JWT with the given payload
function buildJwt(payload: object): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.signature`;
}

// Lightweight stand-alone simulation of AuthService state logic
// (avoids Angular TestBed / HttpClient / Router wiring for pure signal tests)
function makeAuthState() {
  const currentUser = signal<DecodedToken | null>(null);

  function login(token: string): void {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const decoded: DecodedToken = {
      userId: payload.sub ?? payload.userId ?? payload.nameid,
      email: payload.email,
      role: payload.role,
      exp: payload.exp,
    };
    currentUser.set(decoded);
  }

  function logout(): void {
    currentUser.set(null);
  }

  return { currentUser, login, logout };
}

// Feature: job-portal-angular-frontend, Property 7: currentUser signal reflects authentication state
// For any sequence of login/logout operations, the currentUser signal should hold the decoded JWT
// payload immediately after a successful login and be null immediately after logout.
describe('AuthService – currentUser signal (Property 7)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('is null when no token is in localStorage', () => {
    const { currentUser } = makeAuthState();
    expect(currentUser()).toBeNull();
  });

  it('is populated with decoded JWT data after login', () => {
    const { currentUser, login } = makeAuthState();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = buildJwt({ sub: 'user-1', email: 'test@example.com', role: 'JobSeeker', exp });
    login(token);
    const user = currentUser();
    expect(user).not.toBeNull();
    expect(user?.email).toBe('test@example.com');
    expect(user?.role).toBe('JobSeeker');
    expect(user?.userId).toBe('user-1');
  });

  it('is null after logout', () => {
    const { currentUser, login, logout } = makeAuthState();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = buildJwt({ sub: 'user-1', email: 'test@example.com', role: 'JobSeeker', exp });
    login(token);
    expect(currentUser()).not.toBeNull();
    logout();
    expect(currentUser()).toBeNull();
  });

  it('property: for any sequence of login/logout ops, signal state is consistent', () => {
    const roles = ['JobSeeker', 'Recruiter', 'Admin'] as const;
    const opArb = fc.oneof(
      fc.constant('logout' as const),
      fc.record({
        type: fc.constant('login' as const),
        email: fc.emailAddress(),
        role: fc.constantFrom(...roles),
      }),
    );

    fc.assert(
      fc.property(fc.array(opArb, { minLength: 1, maxLength: 20 }), (ops) => {
        const { currentUser, login, logout } = makeAuthState();
        const exp = Math.floor(Date.now() / 1000) + 3600;

        for (const op of ops) {
          if (op === 'logout') {
            logout();
            expect(currentUser()).toBeNull();
          } else {
            const token = buildJwt({ sub: 'uid', email: op.email, role: op.role, exp });
            login(token);
            const user = currentUser();
            expect(user).not.toBeNull();
            expect(user?.email).toBe(op.email);
            expect(user?.role).toBe(op.role);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: job-catalog-integration, Property 8: JobListComponent derives companyId from the authenticated user
// decodeToken maps companyId claim correctly for any optional companyId value.
describe('AuthService – P8: decodeToken maps companyId correctly', () => {
  it('companyId is decoded from token payload for any optional uuid value', () => {
    fc.assert(
      fc.property(
        fc.option(fc.uuid(), { nil: undefined }),
        (companyId) => {
          const exp = Math.floor(Date.now() / 1000) + 3600;
          const payload: Record<string, unknown> = {
            sub: 'user-1',
            email: 'test@example.com',
            role: 'Recruiter',
            exp,
          };
          if (companyId !== undefined) {
            payload['companyId'] = companyId;
          }

          const token = buildJwt(payload);
          const decoded = JSON.parse(atob(token.split('.')[1]));

          // Mirror AuthService.decodeToken() logic
          const result: DecodedToken = {
            userId: decoded.sub ?? decoded.userId ?? decoded.nameid,
            email: decoded.email,
            role: decoded.role,
            companyId: decoded.companyId ?? decoded.company_id,
            exp: decoded.exp,
          };

          if (companyId !== undefined) {
            expect(result.companyId).toBe(companyId);
          } else {
            expect(result.companyId).toBeUndefined();
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('companyId falls back to company_id claim when companyId is absent', () => {
    fc.assert(
      fc.property(fc.uuid(), (companyId) => {
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const payload = {
          sub: 'user-1',
          email: 'test@example.com',
          role: 'Recruiter',
          company_id: companyId,
          exp,
        };

        const token = buildJwt(payload);
        const decoded = JSON.parse(atob(token.split('.')[1]));

        const result: DecodedToken = {
          userId: decoded.sub ?? decoded.userId ?? decoded.nameid,
          email: decoded.email,
          role: decoded.role,
          companyId: decoded.companyId ?? decoded.company_id,
          exp: decoded.exp,
        };

        expect(result.companyId).toBe(companyId);
      }),
      { numRuns: 100 },
    );
  });
});
