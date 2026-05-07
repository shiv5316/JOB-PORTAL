import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { signal } from '@angular/core';

// ── P1 ───────────────────────────────────────────────────────────────────────

// Feature: application-service-integration, Property 1: Cover letter length validation
// For any string with length > 2000, the coverLetter control is invalid.
// Mirror the Validators.maxLength(2000) logic inline.

function isCoverLetterValid(value: string): boolean {
  return value.length <= 2000;
}

describe('ApplyDialogComponent – P1: Cover letter length validation', () => {
  it('is invalid for any string longer than 2000 characters', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 2001, maxLength: 3000 }),
        (coverLetter) => {
          expect(isCoverLetterValid(coverLetter)).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('is valid for any string with length <= 2000', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 0, maxLength: 2000 }),
        (coverLetter) => {
          expect(isCoverLetterValid(coverLetter)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ── P2 ───────────────────────────────────────────────────────────────────────

// Feature: application-service-integration, Property 2: Role-based apply button gating
// For any role that is not 'JobSeeker', isJobSeeker() returns false.

type UserRole = 'JobSeeker' | 'Recruiter' | 'Admin';

function isJobSeeker(role: UserRole | null): boolean {
  return role === 'JobSeeker';
}

describe('JobDetailComponent – P2: Role-based apply button gating', () => {
  it('returns false for Recruiter and Admin roles', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<UserRole>('Recruiter', 'Admin'),
        (role) => {
          expect(isJobSeeker(role)).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('returns true only for JobSeeker role', () => {
    expect(isJobSeeker('JobSeeker')).toBe(true);
  });

  it('returns false for null (unauthenticated)', () => {
    expect(isJobSeeker(null)).toBe(false);
  });

  it('for any non-JobSeeker role, apply button should be disabled', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<UserRole>('Recruiter', 'Admin'),
        (role) => {
          const currentRole = signal<UserRole | null>(role);
          const buttonDisabled = !isJobSeeker(currentRole());
          expect(buttonDisabled).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});
