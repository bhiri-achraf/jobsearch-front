import {
  ApplicationStatus,
  AttemptStatus,
  InterviewMode,
  InterviewStatus,
  MeetingProvider,
  QuestionType,
  CompanySize,
  ContractType,
  ExperienceLevel,
  JobStatus,
  WorkMode,
} from './models';

// What the user reads for each enum value (the backend only sends the constant)

export const WORK_MODES: Record<WorkMode, string> = {
  ONSITE: 'On-site',
  HYBRID: 'Hybrid',
  REMOTE: 'Remote',
};

export const CONTRACT_TYPES: Record<ContractType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
};

export const LEVELS: Record<ExperienceLevel, string> = {
  JUNIOR: 'Junior',
  MID: 'Mid-level',
  SENIOR: 'Senior',
  LEAD: 'Lead',
};

export const COMPANY_SIZES: Record<CompanySize, string> = {
  XS: '1-10 employees',
  S: '11-50 employees',
  M: '51-200 employees',
  L: '201-1000 employees',
  XL: '1000+ employees',
};

export const JOB_STATUSES: Record<JobStatus, { label: string; badge: string }> = {
  DRAFT: { label: 'Draft', badge: 'badge-stone' },
  PUBLISHED: { label: 'Published', badge: 'badge-green' },
  CLOSED: { label: 'Closed', badge: 'badge-amber' },
  ARCHIVED: { label: 'Archived', badge: 'badge-stone' },
};

export const APPLICATION_STATUSES: Record<ApplicationStatus, { label: string; badge: string }> = {
  SUBMITTED: { label: 'Submitted', badge: 'badge-stone' },
  SHORTLISTED: { label: 'Shortlisted', badge: 'badge-brand' },
  ASSESSMENT: { label: 'Assessment', badge: 'badge-brand' },
  INTERVIEW: { label: 'Interview', badge: 'badge-brand' },
  OFFER: { label: 'Offer', badge: 'badge-amber' },
  HIRED: { label: 'Hired', badge: 'badge-green' },
  REJECTED: { label: 'Rejected', badge: 'badge-red' },
  WITHDRAWN: { label: 'Withdrawn', badge: 'badge-stone' },
};

// Same rules as ApplicationStatus.nextAllowed() in the backend, minus what a recruiter can't do:
// WITHDRAWN is the candidate's; ASSESSMENT only when the job has a test (the backend says 409 otherwise).
// Only to show the right buttons: the backend checks again.
export const RECRUITER_NEXT: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: ['SHORTLISTED', 'REJECTED'],
  SHORTLISTED: ['ASSESSMENT', 'INTERVIEW', 'REJECTED'],
  ASSESSMENT: ['INTERVIEW', 'REJECTED'],
  INTERVIEW: ['OFFER', 'REJECTED'],
  OFFER: ['HIRED', 'REJECTED'],
  HIRED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export function canWithdraw(status: ApplicationStatus): boolean {
  return !['HIRED', 'REJECTED', 'WITHDRAWN'].includes(status);
}

export function entries<K extends string, V>(record: Record<K, V>): { key: K; value: V }[] {
  return (Object.keys(record) as K[]).map((key) => ({ key, value: record[key] }));
}

// "2 000 – 3 500 TND", "From 2 000 TND", null when nothing is given
export function salaryText(min: number | null, max: number | null, currency: string | null): string | null {
  if (min === null && max === null) {
    return null;
  }
  const fmt = (n: number) => n.toLocaleString('fr-FR');
  const cur = currency ? ` ${currency}` : '';
  if (min !== null && max !== null) {
    return min === max ? `${fmt(min)}${cur}` : `${fmt(min)} – ${fmt(max)}${cur}`;
  }
  return min !== null ? `From ${fmt(min)}${cur}` : `Up to ${fmt(max!)}${cur}`;
}

export const QUESTION_TYPES: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Single choice',
  MULTIPLE_CHOICE: 'Multiple choice',
  TEXT: 'Text answer',
  CODING: 'Code',
};

export const ATTEMPT_STATUSES: Record<AttemptStatus, { label: string; badge: string }> = {
  IN_PROGRESS: { label: 'In progress', badge: 'badge-amber' },
  SUBMITTED: { label: 'Waiting for grading', badge: 'badge-brand' },
  GRADED: { label: 'Graded', badge: 'badge-green' },
  EXPIRED: { label: 'Expired', badge: 'badge-red' },
};

export const INTERVIEW_MODES: Record<InterviewMode, string> = {
  VIDEO: 'Video call',
  PHONE: 'Phone',
  ONSITE: 'On-site',
};

export const INTERVIEW_STATUSES: Record<InterviewStatus, { label: string; badge: string }> = {
  SCHEDULED: { label: 'Scheduled', badge: 'badge-brand' },
  COMPLETED: { label: 'Completed', badge: 'badge-green' },
  CANCELLED: { label: 'Cancelled', badge: 'badge-stone' },
  NO_SHOW: { label: 'No-show', badge: 'badge-red' },
};

export const PROVIDERS: Record<MeetingProvider, string> = {
  GOOGLE_MEET: 'Google Meet',
  ZOOM: 'Zoom',
  TEAMS: 'Microsoft Teams',
  OTHER: 'Other',
};

// "Mon 21 Dec, 13:00" in the user's own time zone
export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// green / amber / red for a 0..100 score
export function scoreColor(score: number | null | undefined): string {
  if (score === null || score === undefined) return 'text-stone-500';
  return score >= 75 ? 'text-emerald-700' : score >= 50 ? 'text-amber-700' : 'text-red-700';
}
