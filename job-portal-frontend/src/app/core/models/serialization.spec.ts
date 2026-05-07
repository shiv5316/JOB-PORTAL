import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type {
  Job,
  Application,
  Resume,
  Transaction,
  Notification,
  AdminUser,
} from '@app/core/models';
import type {
  JobType,
  ModerationStatus,
} from '@app/core/models/job.models';
import type { ApplicationStatus } from '@app/core/models/application.models';
import type { ResumeTemplate, SkillLevel } from '@app/core/models/resume.models';
import type { NotificationType } from '@app/core/models/notification.models';
import type { UserRole } from '@app/core/models/auth.models';

// Feature: job-portal-angular-frontend, Property 18: API data round-trip serialization
// For any valid API response object, serializing to JSON and deserializing back
// should produce an object deeply equal to the original.

const isoDateArb = fc
  .date({ min: new Date(2020, 0, 1), max: new Date(2029, 11, 31) })
  .filter((d) => !isNaN(d.getTime()))
  .map((d) => d.toISOString());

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

const jobArb: fc.Arbitrary<Job> = fc.record({
  id: fc.uuid(),
  title: fc.string({ minLength: 1, maxLength: 100 }),
  companyId: fc.uuid(),
  companyName: fc.string({ minLength: 1, maxLength: 100 }),
  location: fc.string({ minLength: 1, maxLength: 100 }),
  jobType: jobTypeArb,
  salaryMin: fc.option(fc.integer({ min: 0, max: 1_000_000 }), { nil: undefined }),
  salaryMax: fc.option(fc.integer({ min: 0, max: 2_000_000 }), { nil: undefined }),
  description: fc.string({ minLength: 1, maxLength: 500 }),
  status: moderationStatusArb,
  postedAt: isoDateArb,
  applicationCount: fc.option(fc.integer({ min: 0, max: 10_000 }), { nil: undefined }),
});

const applicationArb: fc.Arbitrary<Application> = fc.record({
  id: fc.uuid(),
  jobId: fc.uuid(),
  jobTitle: fc.string({ minLength: 1, maxLength: 100 }),
  companyName: fc.string({ minLength: 1, maxLength: 100 }),
  applicantId: fc.uuid(),
  applicantName: fc.string({ minLength: 1, maxLength: 100 }),
  coverLetter: fc.option(fc.string({ minLength: 0, maxLength: 2000 }), { nil: undefined }),
  status: appStatusArb,
  appliedAt: isoDateArb,
  statusHistory: fc.option(
    fc.array(
      fc.record({
        status: appStatusArb,
        changedAt: isoDateArb,
        note: fc.option(fc.string({ minLength: 0, maxLength: 200 }), { nil: undefined }),
      }),
      { maxLength: 5 },
    ),
    { nil: undefined },
  ),
});

const resumeArb: fc.Arbitrary<Resume> = fc.record({
  id: fc.uuid(),
  ownerId: fc.uuid(),
  title: fc.string({ minLength: 1, maxLength: 100 }),
  template: resumeTemplateArb,
  summary: fc.string({ minLength: 0, maxLength: 500 }),
  education: fc.array(
    fc.record({
      institution: fc.string({ minLength: 1, maxLength: 100 }),
      degree: fc.string({ minLength: 1, maxLength: 100 }),
      fieldOfStudy: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: undefined }),
      startDate: isoDateArb,
      endDate: fc.option(isoDateArb, { nil: undefined }),
    }),
    { maxLength: 5 },
  ),
  experience: fc.array(
    fc.record({
      company: fc.string({ minLength: 1, maxLength: 100 }),
      jobTitle: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.option(fc.string({ minLength: 0, maxLength: 500 }), { nil: undefined }),
      startDate: isoDateArb,
      endDate: fc.option(isoDateArb, { nil: undefined }),
    }),
    { maxLength: 5 },
  ),
  skills: fc.array(
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 50 }),
      level: skillLevelArb,
    }),
    { maxLength: 10 },
  ),
  projects: fc.array(
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.option(fc.string({ minLength: 0, maxLength: 300 }), { nil: undefined }),
      url: fc.option(fc.webUrl(), { nil: undefined }),
    }),
    { maxLength: 5 },
  ),
  certifications: fc.array(
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 100 }),
      issuer: fc.string({ minLength: 1, maxLength: 100 }),
      issueDate: isoDateArb,
      expiryDate: fc.option(isoDateArb, { nil: undefined }),
      url: fc.option(fc.webUrl(), { nil: undefined }),
    }),
    { maxLength: 5 },
  ),
  updatedAt: isoDateArb,
});

const transactionArb: fc.Arbitrary<Transaction> = fc.record({
  id: fc.uuid(),
  type: fc.constantFrom<'Credit' | 'Debit'>('Credit', 'Debit'),
  points: fc.integer({ min: 0, max: 100_000 }),
  description: fc.string({ minLength: 1, maxLength: 200 }),
  createdAt: isoDateArb,
  recruiterEmail: fc.option(fc.emailAddress(), { nil: undefined }),
});

const notificationArb: fc.Arbitrary<Notification> = fc.record({
  id: fc.uuid(),
  message: fc.string({ minLength: 1, maxLength: 200 }),
  type: notifTypeArb,
  targetUrl: fc.option(fc.webUrl(), { nil: undefined }),
  isRead: fc.boolean(),
  receivedAt: isoDateArb,
});

const adminUserArb: fc.Arbitrary<AdminUser> = fc.record({
  id: fc.uuid(),
  email: fc.emailAddress(),
  role: userRoleArb,
  emailVerified: fc.boolean(),
  isDeleted: fc.boolean(),
  registeredAt: isoDateArb,
});

function roundTrip<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

describe('API data round-trip serialization (Property 18)', () => {
  it('Job round-trips through JSON without data loss', () => {
    fc.assert(
      fc.property(jobArb, (job) => {
        expect(roundTrip(job)).toEqual(job);
      }),
      { numRuns: 100 },
    );
  });

  it('Application round-trips through JSON without data loss', () => {
    fc.assert(
      fc.property(applicationArb, (app) => {
        expect(roundTrip(app)).toEqual(app);
      }),
      { numRuns: 100 },
    );
  });

  it('Resume round-trips through JSON without data loss', () => {
    fc.assert(
      fc.property(resumeArb, (resume) => {
        expect(roundTrip(resume)).toEqual(resume);
      }),
      { numRuns: 100 },
    );
  });

  it('Transaction round-trips through JSON without data loss', () => {
    fc.assert(
      fc.property(transactionArb, (tx) => {
        expect(roundTrip(tx)).toEqual(tx);
      }),
      { numRuns: 100 },
    );
  });

  it('Notification round-trips through JSON without data loss', () => {
    fc.assert(
      fc.property(notificationArb, (n) => {
        expect(roundTrip(n)).toEqual(n);
      }),
      { numRuns: 100 },
    );
  });

  it('AdminUser round-trips through JSON without data loss', () => {
    fc.assert(
      fc.property(adminUserArb, (user) => {
        expect(roundTrip(user)).toEqual(user);
      }),
      { numRuns: 100 },
    );
  });
});
