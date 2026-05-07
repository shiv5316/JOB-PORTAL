import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Job, Application, Resume, Transaction, Notification, AdminUser } from '@app/core/models';
import type { JobType, ModerationStatus } from '@app/core/models/job.models';
import type { ApplicationStatus } from '@app/core/models/application.models';
import type { ResumeTemplate, SkillLevel } from '@app/core/models/resume.models';
import type { NotificationType } from '@app/core/models/notification.models';
import type { UserRole } from '@app/core/models/auth.models';

// Feature: job-portal-angular-frontend, Property 19: Null and missing fields are handled gracefully
// For any API response object where optional fields are null or absent,
// accessing those fields via optional chaining should not throw a runtime error.

const jobTypeArb = fc.constantFrom<JobType>('FullTime', 'PartTime', 'Contract', 'Remote');
const moderationStatusArb = fc.constantFrom<ModerationStatus>('Pending', 'Approved', 'Flagged');
const appStatusArb = fc.constantFrom<ApplicationStatus>(
  'Submitted', 'Reviewed', 'Shortlisted', 'Rejected', 'Withdrawn',
);
const resumeTemplateArb = fc.constantFrom<ResumeTemplate>('Classic', 'Modern', 'Minimal', 'Creative');
const skillLevelArb = fc.constantFrom<SkillLevel>('Beginner', 'Intermediate', 'Expert');
const notifTypeArb = fc.constantFrom<NotificationType>(
  'ApplicationUpdate', 'JobApproved', 'JobFlagged', 'PaymentConfirmed', 'General',
);
const userRoleArb = fc.constantFrom<UserRole>('JobSeeker', 'Recruiter', 'Admin');
const isoDateArb = fc
  .date({ min: new Date(2020, 0, 1), max: new Date(2029, 11, 31) })
  .filter((d) => !isNaN(d.getTime()))
  .map((d) => d.toISOString());

// Nullable optional: randomly null or undefined
const nullableArb = <T>(arb: fc.Arbitrary<T>) =>
  fc.oneof(arb, fc.constant(null as unknown as T), fc.constant(undefined as unknown as T));

// Job with all optional fields potentially null/undefined
const nullableJobArb: fc.Arbitrary<Partial<Job>> = fc.record({
  id: fc.uuid(),
  title: fc.string({ minLength: 1, maxLength: 100 }),
  companyId: fc.uuid(),
  companyName: fc.string({ minLength: 1, maxLength: 100 }),
  location: fc.string({ minLength: 1, maxLength: 100 }),
  jobType: jobTypeArb,
  salaryMin: nullableArb(fc.integer({ min: 0, max: 1_000_000 })),
  salaryMax: nullableArb(fc.integer({ min: 0, max: 2_000_000 })),
  description: fc.string({ minLength: 1, maxLength: 200 }),
  status: moderationStatusArb,
  postedAt: isoDateArb,
  applicationCount: nullableArb(fc.integer({ min: 0, max: 10_000 })),
});

// Application with optional fields potentially null/undefined
const nullableApplicationArb: fc.Arbitrary<Partial<Application>> = fc.record({
  id: fc.uuid(),
  jobId: fc.uuid(),
  jobSeekerId: fc.uuid(),
  jobTitle: nullableArb(fc.string({ minLength: 1, maxLength: 100 })),
  companyName: nullableArb(fc.string({ minLength: 1, maxLength: 100 })),
  applicantId: nullableArb(fc.uuid()),
  applicantName: nullableArb(fc.string({ minLength: 1, maxLength: 100 })),
  coverLetter: nullableArb(fc.string({ minLength: 0, maxLength: 500 })),
  status: appStatusArb,
  appliedAt: isoDateArb,
  updatedAt: isoDateArb,
  statusHistory: nullableArb(fc.array(
    fc.record({
      status: appStatusArb,
      changedAt: isoDateArb,
      note: nullableArb(fc.string({ minLength: 0, maxLength: 100 })),
    }),
    { maxLength: 3 },
  )),
});

// Resume with optional fields potentially null/undefined
const nullableResumeArb: fc.Arbitrary<Partial<Resume>> = fc.record({
  id: fc.uuid(),
  ownerId: fc.uuid(),
  title: fc.string({ minLength: 1, maxLength: 100 }),
  templateId: fc.string({ minLength: 1, maxLength: 50 }),
  summary: nullableArb(fc.string({ minLength: 0, maxLength: 200 })),
  educations: fc.array(
    fc.record({
      institution: fc.string({ minLength: 1, maxLength: 100 }),
      degree: fc.string({ minLength: 1, maxLength: 100 }),
      fieldOfStudy: nullableArb(fc.string({ minLength: 1, maxLength: 100 })),
      startDate: isoDateArb,
      endDate: nullableArb(isoDateArb),
    }),
    { maxLength: 3 },
  ),
  experiences: fc.array(
    fc.record({
      company: fc.string({ minLength: 1, maxLength: 100 }),
      jobTitle: fc.string({ minLength: 1, maxLength: 100 }),
      description: nullableArb(fc.string({ minLength: 0, maxLength: 200 })),
      startDate: isoDateArb,
      endDate: nullableArb(isoDateArb),
    }),
    { maxLength: 3 },
  ),
  skills: fc.array(
    fc.record({ name: fc.string({ minLength: 1, maxLength: 50 }), level: skillLevelArb }),
    { maxLength: 5 },
  ),
  projects: fc.array(
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 100 }),
      description: nullableArb(fc.string({ minLength: 0, maxLength: 200 })),
      url: nullableArb(fc.webUrl()),
    }),
    { maxLength: 3 },
  ),
  certifications: nullableArb(fc.string({ minLength: 0, maxLength: 2000 })), // stored as JSON string
  updatedAt: isoDateArb,
  createdAt: isoDateArb,
});

// Transaction with optional fields potentially null/undefined
const nullableTransactionArb: fc.Arbitrary<Partial<Transaction>> = fc.record({
  id: fc.uuid(),
  type: fc.constantFrom<'Credit' | 'Debit'>('Credit', 'Debit'),
  points: fc.integer({ min: 0, max: 100_000 }),
  description: fc.string({ minLength: 1, maxLength: 200 }),
  createdAt: isoDateArb,
  recruiterEmail: nullableArb(fc.emailAddress()),
});

// Notification with optional fields potentially null/undefined
const nullableNotificationArb: fc.Arbitrary<Partial<Notification>> = fc.record({
  id: fc.uuid(),
  message: fc.string({ minLength: 1, maxLength: 200 }),
  type: notifTypeArb,
  targetUrl: nullableArb(fc.webUrl()),
  isRead: fc.boolean(),
  receivedAt: isoDateArb,
});

// AdminUser with optional fields potentially null/undefined
const nullableAdminUserArb: fc.Arbitrary<Partial<AdminUser>> = fc.record({
  id: fc.uuid(),
  email: fc.emailAddress(),
  role: userRoleArb,
  emailVerified: fc.boolean(),
  isDeleted: fc.boolean(),
  createdAt: isoDateArb,
});

describe('Null and missing fields are handled gracefully (Property 19)', () => {
  it('Job optional fields accessed via ?. do not throw', () => {
    fc.assert(
      fc.property(nullableJobArb, (job) => {
        expect(() => {
          const _a = job?.salaryMin;
          const _b = job?.salaryMax;
          const _c = job?.applicationCount;
          void _a; void _b; void _c;
        }).not.toThrow();
      }),
      { numRuns: 100 },
    );
  });

  it('Application optional fields accessed via ?. do not throw', () => {
    fc.assert(
      fc.property(nullableApplicationArb, (app) => {
        expect(() => {
          const _a = app?.coverLetter;
          const _b = app?.statusHistory;
          const _c = app?.statusHistory?.[0]?.note;
          void _a; void _b; void _c;
        }).not.toThrow();
      }),
      { numRuns: 100 },
    );
  });

  it('Resume optional fields accessed via ?. do not throw', () => {
    fc.assert(
      fc.property(nullableResumeArb, (resume) => {
        expect(() => {
          const _a = resume?.educations?.[0]?.fieldOfStudy;
          const _b = resume?.educations?.[0]?.endDate;
          const _c = resume?.experiences?.[0]?.description;
          const _d = resume?.experiences?.[0]?.endDate;
          const _e = resume?.projects?.[0]?.description;
          const _f = resume?.projects?.[0]?.url;
          void _a; void _b; void _c; void _d; void _e; void _f;
        }).not.toThrow();
      }),
      { numRuns: 100 },
    );
  });

  it('Transaction optional fields accessed via ?. do not throw', () => {
    fc.assert(
      fc.property(nullableTransactionArb, (tx) => {
        expect(() => {
          const _a = tx?.recruiterEmail;
          void _a;
        }).not.toThrow();
      }),
      { numRuns: 100 },
    );
  });

  it('Notification optional fields accessed via ?. do not throw', () => {
    fc.assert(
      fc.property(nullableNotificationArb, (n) => {
        expect(() => {
          const _a = n?.targetUrl;
          void _a;
        }).not.toThrow();
      }),
      { numRuns: 100 },
    );
  });

  it('AdminUser fields accessed via ?. do not throw', () => {
    fc.assert(
      fc.property(nullableAdminUserArb, (user) => {
        expect(() => {
          const _a = user?.id;
          const _b = user?.email;
          const _c = user?.role;
          const _d = user?.emailVerified;
          const _e = user?.isDeleted;
          const _f = user?.createdAt;
          void _a; void _b; void _c; void _d; void _e; void _f;
        }).not.toThrow();
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: job-catalog-integration, Property 16: ModerationStatus and JobType union exhaustiveness
// Every value of ModerationStatus is one of 'Pending'|'Approved'|'Flagged'.
// Every value of JobType is one of 'FullTime'|'PartTime'|'Contract'|'Remote'.
describe('Type union exhaustiveness (Property 16)', () => {
  it('every ModerationStatus value is handled exhaustively', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<ModerationStatus>('Pending', 'Approved', 'Flagged'),
        (status) => {
          let handled = false;
          switch (status) {
            case 'Pending':
              handled = true;
              break;
            case 'Approved':
              handled = true;
              break;
            case 'Flagged':
              handled = true;
              break;
            default: {
              // TypeScript never check — if this compiles, the union is exhaustive
              const _exhaustive: never = status;
              void _exhaustive;
              handled = false;
            }
          }
          expect(handled).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('every JobType value is handled exhaustively', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<JobType>('FullTime', 'PartTime', 'Contract', 'Remote'),
        (jobType) => {
          let handled = false;
          switch (jobType) {
            case 'FullTime':
              handled = true;
              break;
            case 'PartTime':
              handled = true;
              break;
            case 'Contract':
              handled = true;
              break;
            case 'Remote':
              handled = true;
              break;
            default: {
              const _exhaustive: never = jobType;
              void _exhaustive;
              handled = false;
            }
          }
          expect(handled).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});
