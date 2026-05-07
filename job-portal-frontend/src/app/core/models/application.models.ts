export interface Application {
  id: string;
  jobId: string;
  jobSeekerId: string;    // backend returns jobSeekerId, not applicantId
  jobTitle?: string;      // not returned by backend — optional for display enrichment
  companyName?: string;   // not returned by backend — optional for display enrichment
  applicantId?: string;   // alias kept for compatibility
  applicantName?: string; // not returned by backend — optional
  coverLetter?: string;
  resumeId?: string;
  status: ApplicationStatus;
  appliedAt: string;      // ISO 8601
  updatedAt: string;      // ISO 8601
  statusHistory?: StatusHistoryEntry[];
}

export type ApplicationStatus = 'Submitted' | 'Reviewed' | 'Shortlisted' | 'Rejected' | 'Withdrawn';

export interface StatusHistoryEntry {
  status: ApplicationStatus;
  changedAt: string; // ISO 8601
  note?: string;
}

export interface CreateApplicationRequest {
  jobId: string;
  coverLetter?: string;
  resumeId?: string;
}

export interface UpdateStatusRequest {
  newStatus: string;
}
