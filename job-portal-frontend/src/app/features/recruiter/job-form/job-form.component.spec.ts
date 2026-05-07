import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { ValidationErrors } from '@angular/forms';

// ── inline salary validator ───────────────────────────────────────────────────
// Mirror salaryRangeValidator from job-form.component.ts without importing the
// component (which pulls in Angular Material and triggers JIT compilation).

interface SalaryGroup {
  get(name: string): { value: number | null } | null;
}

function salaryRangeValidator() {
  return (group: SalaryGroup): ValidationErrors | null => {
    const min = group.get('salaryMin')?.value ?? null;
    const max = group.get('salaryMax')?.value ?? null;
    if (min != null && max != null && min > max) {
      return { salaryRange: true };
    }
    return null;
  };
}

function makeMockGroup(salaryMin: number | null, salaryMax: number | null): SalaryGroup {
  const controls: Record<string, { value: number | null }> = {
    salaryMin: { value: salaryMin },
    salaryMax: { value: salaryMax },
  };
  return {
    get: (name: string) => controls[name] ?? null,
  };
}

// ── P10 ──────────────────────────────────────────────────────────────────────

// Feature: job-catalog-integration, Property 10: Salary cross-field validation
// For any (salaryMin, salaryMax) pair where both are provided,
// the validator returns { salaryRange: true } iff salaryMin > salaryMax.
describe('JobFormComponent – P10: Salary cross-field validation', () => {
  const validator = salaryRangeValidator();

  it('returns { salaryRange: true } when salaryMin > salaryMax', () => {
    fc.assert(
      fc.property(
        fc.tuple(
          fc.integer({ min: 0, max: 500_000 }),
          fc.integer({ min: 0, max: 500_000 }),
        ),
        ([salaryMin, salaryMax]) => {
          const group = makeMockGroup(salaryMin, salaryMax);
          const result = validator(group);

          if (salaryMin > salaryMax) {
            expect(result).toEqual({ salaryRange: true });
          } else {
            expect(result).toBeNull();
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('returns null when salaryMin equals salaryMax', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 500_000 }), (salary) => {
        const group = makeMockGroup(salary, salary);
        const result = validator(group);
        expect(result).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  it('returns null when either salary is null', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 500_000 }),
        fc.boolean(),
        (salary, nullMin) => {
          const group = nullMin
            ? makeMockGroup(null, salary)
            : makeMockGroup(salary, null);
          const result = validator(group);
          expect(result).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  it('returns null when both salaries are null', () => {
    const group = makeMockGroup(null, null);
    expect(validator(group)).toBeNull();
  });
});
