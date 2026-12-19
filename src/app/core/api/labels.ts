import {
  ApplicationStatus,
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
// WITHDRAWN is the candidate's, ASSESSMENT needs an assessment (not built yet).
// Only to show the right buttons: the backend checks again.
export const RECRUITER_NEXT: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: ['SHORTLISTED', 'REJECTED'],
  SHORTLISTED: ['INTERVIEW', 'REJECTED'],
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
