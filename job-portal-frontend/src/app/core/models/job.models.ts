export interface Job {
  id: string;
  title: string;
  companyId: string;
  companyName: string;
  location: string;
  jobType: JobType;
  salaryMin?: number;
  salaryMax?: number;
  description: string;
  status: ModerationStatus;
  postedAt: string; // ISO 8601
  applicationCount?: number;
}

export type JobType = 'FullTime' | 'PartTime' | 'Contract' | 'Remote';
export type ModerationStatus = 'Pending' | 'Approved' | 'Flagged';

export interface JobSearchRequest {
  q?: string;
  location?: string;
  jobType?: JobType;
  salaryMin?: number;
  salaryMax?: number;
  page?: number;
  limit?: number;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface CreateJobRequest {
  companyId: string;
  title: string;
  description: string;
  location: string;
  jobType: JobType;
  salaryMin?: number;
  salaryMax?: number;
}

export interface UpdateJobRequest {
  title?: string;
  description?: string;
  location?: string;
  jobType?: JobType;
  salaryMin?: number;
  salaryMax?: number;
}

// ── Company Models ──────────────────────────────────────────────
export interface Company {
  id: string;
  name: string;
  description?: string;
  website?: string;
  logoUrl?: string;
  industry?: string;
  location?: string;
}

export interface CreateCompanyRequest {
  name: string;
  description?: string;
  website?: string;
  logoUrl?: string;
  industry?: string;
  location?: string;
}

export interface CompanyReview {
  id: string;
  companyId: string;
  userId: string;
  userName?: string;
  rating: number;
  comment: string;
  createdAt: string; // ISO 8601
}

export interface CreateReviewRequest {
  rating: number;
  comment: string;
}
