// The backend's JSON, typed. One interface per Java record (same names, same fields).
// Dates: Instant -> ISO string "2026-02-19T10:00:00Z", LocalDate -> "2026-02-19".

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

// ── enums ──────────────────────────────────────────────
export type WorkMode = 'ONSITE' | 'HYBRID' | 'REMOTE';
export type ContractType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
export type ExperienceLevel = 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD';
export type JobStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
export type ApplicationStatus =
  | 'SUBMITTED'
  | 'SHORTLISTED'
  | 'ASSESSMENT'
  | 'INTERVIEW'
  | 'OFFER'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN';
export type AiStatus = 'PENDING' | 'DONE' | 'FAILED' | 'SKIPPED';
export type CompanySize = 'XS' | 'S' | 'M' | 'L' | 'XL';
export type MemberRole = 'OWNER' | 'RECRUITER';

// ── jobs ───────────────────────────────────────────────
export interface JobSkill {
  skillId: number;
  name: string;
  required: boolean;
}

export interface PublicJobSummary {
  id: number;
  title: string;
  companyName: string;
  companySlug: string;
  companyLogoUrl: string | null;
  categoryName: string | null;
  location: string | null;
  workMode: WorkMode;
  contractType: ContractType;
  experienceLevel: ExperienceLevel | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  publishedAt: string | null;
  closesAt: string | null;
}

export interface PublicJob extends PublicJobSummary {
  description: string;
  companyAbout: string | null;
  skills: JobSkill[];
}

export interface JobSearchFilter {
  q?: string;
  workMode?: WorkMode | '';
  contractType?: ContractType | '';
  level?: ExperienceLevel | '';
  salaryMin?: number | null;
}

// the employer's own view of a job
export interface Job {
  id: number;
  title: string;
  description: string;
  categoryId: number | null;
  categoryName: string | null;
  location: string | null;
  workMode: WorkMode;
  contractType: ContractType;
  experienceLevel: ExperienceLevel | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  status: JobStatus;
  publishedAt: string | null;
  closesAt: string | null;
  createdAt: string;
  updatedAt: string;
  skills: JobSkill[];
}

export interface JobSummary {
  id: number;
  title: string;
  status: JobStatus;
  workMode: WorkMode;
  contractType: ContractType;
  location: string | null;
  publishedAt: string | null;
  closesAt: string | null;
  createdAt: string;
}

export interface JobRequest {
  title: string;
  description: string;
  categoryId: number | null;
  location: string | null;
  workMode: WorkMode;
  contractType: ContractType;
  experienceLevel: ExperienceLevel | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  closesAt: string | null;
  skills: { name: string; required: boolean }[];
}

// ── companies ──────────────────────────────────────────
export interface PublicCompany {
  name: string;
  slug: string;
  industry: string | null;
  sizeRange: CompanySize | null;
  website: string | null;
  address: string | null;
  about: string | null;
  logoUrl: string | null;
}

export interface Company {
  id: number;
  name: string;
  slug: string;
  industry: string | null;
  sizeRange: CompanySize | null;
  website: string | null;
  address: string | null;
  about: string | null;
  hasLogo: boolean;
  verified: boolean;
  memberRole: MemberRole;
}

export interface CompanyRequest {
  name: string;
  industry: string | null;
  sizeRange: CompanySize | null;
  website: string | null;
  address: string | null;
  about: string | null;
}

// ── applications ───────────────────────────────────────
export interface Application {
  id: number;
  jobId: number;
  jobTitle: string;
  companyName: string;
  companySlug: string;
  companyLogoUrl: string | null;
  status: ApplicationStatus;
  cvFileName: string;
  coverLetter: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmployerApplication {
  id: number;
  status: ApplicationStatus;
  candidateId: number;
  candidateName: string;
  candidateHeadline: string | null;
  candidateLocation: string | null;
  candidateEmail: string;
  cvFileName: string;
  cvUrl: string;
  coverLetter: string | null;
  aiStatus: AiStatus;
  aiScore: number | null;
  appliedAt: string;
  updatedAt: string;
}

export interface Note {
  id: number;
  body: string;
  authorId: number | null;
  authorEmail: string | null;
  createdAt: string;
}

// ── candidate profile ──────────────────────────────────
export interface CandidateProfile {
  fullName: string;
  headline: string | null;
  birthDate: string | null;
  location: string | null;
  phone: string | null;
  bio: string | null;
  openToWork: boolean;
}

export interface CandidateSkill {
  skillId: number;
  name: string;
  level: number;
}

export interface Experience {
  id: number;
  jobTitle: string;
  companyName: string;
  startDate: string;
  endDate: string | null;
  description: string | null;
}

export interface Education {
  id: number;
  degree: string;
  fieldOfStudy: string | null;
  institution: string;
  startDate: string | null;
  endDate: string | null;
}

export interface Certification {
  id: number;
  name: string;
  issuer: string;
  issueDate: string | null;
  expirationDate: string | null;
  credentialUrl: string | null;
}

export interface CvDocument {
  id: number;
  label: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  isDefault: boolean;
  createdAt: string;
}
