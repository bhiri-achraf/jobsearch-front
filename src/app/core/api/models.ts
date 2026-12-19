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
  categoryId?: number | null;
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
  assessmentId: number | null;
  assessmentTitle: string | null;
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
  assessmentId: number | null;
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
  fileUrl: string;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
}

// ── notifications ──────────────────────────────────────
export type NotificationType =
  | 'APPLICATION_RECEIVED'
  | 'APPLICATION_STATUS_CHANGED'
  | 'ASSESSMENT_ASSIGNED'
  | 'ASSESSMENT_SUBMITTED'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_CANCELLED';

export interface AppNotification {
  id: number;
  type: NotificationType;
  title: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

// ── assessments ────────────────────────────────────────
export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TEXT' | 'CODING';
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED' | 'EXPIRED';

export interface AssessmentSummary {
  id: number;
  title: string;
  durationMinutes: number;
  passPercent: number;
  questionCount: number;
  maxScore: number;
  attemptCount: number;
  createdAt: string;
}

export interface AssessmentOption {
  id: number;
  position: number;
  label: string;
  correct: boolean;
}

export interface AssessmentQuestion {
  id: number;
  position: number;
  type: QuestionType;
  prompt: string;
  points: number;
  codeLanguage: string | null;
  starterCode: string | null;
  options: AssessmentOption[];
}

export interface Assessment {
  id: number;
  title: string;
  instructions: string | null;
  durationMinutes: number;
  passPercent: number;
  archived: boolean;
  maxScore: number;
  attemptCount: number;
  createdAt: string;
  questions: AssessmentQuestion[];
}

export interface AssessmentRequest {
  title: string;
  instructions: string | null;
  durationMinutes: number;
  passPercent: number;
  questions: {
    type: QuestionType;
    prompt: string;
    points: number;
    codeLanguage: string | null;
    starterCode: string | null;
    options: { label: string; correct: boolean }[];
  }[];
}

// the candidate's view: no `correct` anywhere
export interface CandidateAttempt {
  id: number;
  applicationId: number;
  title: string;
  instructions: string | null;
  status: AttemptStatus;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  serverNow: string;
  maxScore: number;
  totalScore: number | null;
  passed: boolean | null;
  questions: {
    id: number;
    position: number;
    type: QuestionType;
    prompt: string;
    points: number;
    codeLanguage: string | null;
    starterCode: string | null;
    options: { id: number; label: string }[];
    selectedOptionIds: number[];
    textAnswer: string | null;
  }[];
}

export interface AttemptReview {
  id: number;
  applicationId: number;
  title: string;
  status: AttemptStatus;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  maxScore: number;
  autoScore: number | null;
  manualScore: number | null;
  totalScore: number | null;
  passPercent: number;
  passed: boolean | null;
  gradedByEmail: string | null;
  gradedAt: string | null;
  answers: {
    questionId: number;
    position: number;
    type: QuestionType;
    prompt: string;
    points: number;
    options: { id: number; label: string; correct: boolean; selected: boolean }[];
    textAnswer: string | null;
    pointsAwarded: number | null;
    needsGrading: boolean;
  }[];
}

export interface AttemptSummary {
  assessmentId: number;
  title: string;
  durationMinutes: number;
  questionCount: number;
  attemptId: number | null;
  status: AttemptStatus | null;
  deadlineAt: string | null;
  submittedAt: string | null;
  totalScore: number | null;
  maxScore: number;
  passed: boolean | null;
}

// ── interviews ─────────────────────────────────────────
export type InterviewMode = 'VIDEO' | 'PHONE' | 'ONSITE';
export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type MeetingProvider = 'GOOGLE_MEET' | 'ZOOM' | 'TEAMS' | 'OTHER';

export interface Interview {
  id: number;
  applicationId: number;
  jobId: number;
  jobTitle: string;
  companyName: string;
  candidateName: string;
  scheduledAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  provider: MeetingProvider | null;
  meetingUrl: string | null;
  location: string | null;
  status: InterviewStatus;
  interviewerEmail: string | null;
  feedback: string | null;
  rating: number | null;
}

export interface InterviewRequest {
  scheduledAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  provider: MeetingProvider | null;
  meetingUrl: string | null;
  location: string | null;
  interviewerId: number | null;
}

export interface CompanyMember {
  userId: number;
  email: string;
  memberRole: MemberRole;
  jobTitle: string | null;
}

// ── application detail pages ───────────────────────────
export interface TimelineItem {
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  note: string | null;
  at: string;
}

export interface ApplicationDetail {
  application: Application;
  timeline: TimelineItem[];
  assessment: AttemptSummary | null;
  interviews: Interview[];
}

export interface AiBreakdown {
  score: number;
  skills: number;
  experience: number;
  education: number;
  strengths: string[];
  gaps: string[];
  scorer: string;
}

export interface CandidateView {
  id: number;
  fullName: string;
  email: string;
  headline: string | null;
  location: string | null;
  phone: string | null;
  bio: string | null;
  openToWork: boolean;
  skills: CandidateSkill[];
  experiences: Experience[];
  educations: Education[];
}

export interface EmployerApplicationDetail {
  application: EmployerApplication;
  jobId: number;
  jobTitle: string;
  jobHasAssessment: boolean;
  nextStatuses: ApplicationStatus[];
  aiBreakdown: AiBreakdown | null;
  candidate: CandidateView;
  timeline: TimelineItem[];
  notes: Note[];
  assessment: AttemptSummary | null;
  interviews: Interview[];
}

// ── employer dashboard ─────────────────────────────────
export interface Dashboard {
  jobsByStatus: Partial<Record<JobStatus, number>>;
  applicationsByStatus: Partial<Record<ApplicationStatus, number>>;
  totalApplications: number;
  applicationsThisWeek: number;
  averageAiScore: number | null;
  interviewsNext7Days: number;
  testsToGrade: number;
  topJobs: { jobId: number; title: string; status: JobStatus; applications: number }[];
  recentApplications: {
    id: number;
    jobId: number;
    candidateName: string;
    jobTitle: string;
    status: ApplicationStatus;
    aiScore: number | null;
    createdAt: string;
  }[];
  upcomingInterviews: Interview[];
}

// ── admin ──────────────────────────────────────────────
export interface AdminStats {
  candidates: number;
  employers: number;
  companies: number;
  companiesToVerify: number;
  publishedJobs: number;
  applications: number;
  interviews: number;
}

export interface AdminUser {
  id: number;
  email: string;
  role: 'CANDIDATE' | 'EMPLOYER' | 'ADMIN';
  active: boolean;
  demo: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminCompany {
  id: number;
  name: string;
  slug: string;
  industry: string | null;
  website: string | null;
  verified: boolean;
  ownerEmail: string | null;
  jobCount: number;
  createdAt: string;
}

export interface SkillUsage {
  id: number;
  name: string;
  candidates: number;
  jobs: number;
}
