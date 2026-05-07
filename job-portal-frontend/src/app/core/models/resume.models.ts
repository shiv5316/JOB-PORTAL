export interface Resume {
  id: string;
  ownerId: string;
  title: string;
  templateId: string;          // backend returns templateId (string), not template
  summary?: string;            // optional — may be null
  isUploaded?: boolean;        // true if this resume was uploaded as a PDF file
  educations: EducationEntry[];   // backend uses plural with 's'
  experiences: ExperienceEntry[]; // backend uses plural with 's'
  skills: SkillEntry[];
  projects: ProjectEntry[];
  certifications?: string;     // backend stores as JSON string, not array
  updatedAt: string;           // ISO 8601
  createdAt: string;           // ISO 8601
}

export type ResumeTemplate = 'Classic' | 'Modern' | 'Minimal' | 'Creative';

export interface EducationEntry {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startDate: string;
  endDate?: string; // null = "Present"
}

export interface ExperienceEntry {
  company: string;
  jobTitle: string;
  description?: string; // HTML from ngx-quill
  startDate: string;
  endDate?: string; // null = "Current Role"
}

export interface SkillEntry {
  name: string;
  level: SkillLevel;
}

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Expert';

export interface ProjectEntry {
  name: string;
  description?: string;
  url?: string;
}

export interface CertificationEntry {
  name: string;
  issuer: string;
  issueDate: string;   // ISO 8601
  expiryDate?: string; // ISO 8601, optional
  url?: string;
}

export type UnlockStatus = 'Pending' | 'Approved' | 'Rejected';

export interface UnlockRequest {
  unlockRequestId: string;
  status: UnlockStatus;
}
