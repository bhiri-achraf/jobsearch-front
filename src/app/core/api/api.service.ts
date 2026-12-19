import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Application,
  ApplicationStatus,
  CandidateProfile,
  CandidateSkill,
  Certification,
  Company,
  CompanyRequest,
  CvDocument,
  Education,
  EmployerApplication,
  Experience,
  Job,
  JobRequest,
  JobSearchFilter,
  JobStatus,
  JobSummary,
  Note,
  PageResponse,
  PublicCompany,
  PublicJob,
  PublicJobSummary,
} from './models';

// HttpParams without the empty values (no "?q=&workMode=")
function params(values: Record<string, unknown>): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== '') {
      p = p.set(key, String(value));
    }
  }
  return p;
}

// Public pages: anyone can call these
@Injectable({ providedIn: 'root' })
export class PublicApi {
  private readonly http = inject(HttpClient);

  searchJobs(filter: JobSearchFilter, page: number, sort: string, size = 10): Observable<PageResponse<PublicJobSummary>> {
    return this.http.get<PageResponse<PublicJobSummary>>('/api/jobs', {
      params: params({ ...filter, page, size, sort }),
    });
  }

  job(id: number): Observable<PublicJob> {
    return this.http.get<PublicJob>(`/api/jobs/${id}`);
  }

  company(slug: string): Observable<PublicCompany> {
    return this.http.get<PublicCompany>(`/api/companies/${slug}`);
  }

  // /api/files/{id}: needs the Bearer token, so it can't be a plain <a href>
  download(url: string): Observable<Blob> {
    return this.http.get(url, { responseType: 'blob' });
  }
}

// /api/me/** for a CANDIDATE
@Injectable({ providedIn: 'root' })
export class CandidateApi {
  private readonly http = inject(HttpClient);

  profile(): Observable<CandidateProfile> {
    return this.http.get<CandidateProfile>('/api/me/profile');
  }
  updateProfile(body: CandidateProfile): Observable<CandidateProfile> {
    return this.http.put<CandidateProfile>('/api/me/profile', body);
  }

  skills(): Observable<CandidateSkill[]> {
    return this.http.get<CandidateSkill[]>('/api/me/skills');
  }
  replaceSkills(skills: { name: string; level: number }[]): Observable<CandidateSkill[]> {
    return this.http.put<CandidateSkill[]>('/api/me/skills', { skills });
  }

  // experiences, educations, certifications: the same 4 calls each
  list<T>(kind: 'experiences' | 'educations' | 'certifications'): Observable<T[]> {
    return this.http.get<T[]>(`/api/me/${kind}`);
  }
  create<T>(kind: 'experiences' | 'educations' | 'certifications', body: unknown): Observable<T> {
    return this.http.post<T>(`/api/me/${kind}`, body);
  }
  update<T>(kind: 'experiences' | 'educations' | 'certifications', id: number, body: unknown): Observable<T> {
    return this.http.put<T>(`/api/me/${kind}/${id}`, body);
  }
  remove(kind: 'experiences' | 'educations' | 'certifications', id: number): Observable<void> {
    return this.http.delete<void>(`/api/me/${kind}/${id}`);
  }

  cvs(): Observable<CvDocument[]> {
    return this.http.get<CvDocument[]>('/api/me/cvs');
  }
  uploadCv(file: File, label: string): Observable<CvDocument> {
    const form = new FormData();
    form.append('file', file);
    form.append('label', label);
    return this.http.post<CvDocument>('/api/me/cvs', form);
  }
  makeDefaultCv(id: number): Observable<CvDocument> {
    return this.http.put<CvDocument>(`/api/me/cvs/${id}/default`, null);
  }
  deleteCv(id: number): Observable<void> {
    return this.http.delete<void>(`/api/me/cvs/${id}`);
  }

  apply(jobId: number, cvId: number | null, coverLetter: string | null): Observable<Application> {
    return this.http.post<Application>(`/api/jobs/${jobId}/apply`, { cvId, coverLetter });
  }
  applications(status: ApplicationStatus | '', page: number, size = 20): Observable<PageResponse<Application>> {
    return this.http.get<PageResponse<Application>>('/api/me/applications', { params: params({ status, page, size }) });
  }
  withdraw(id: number): Observable<Application> {
    return this.http.post<Application>(`/api/me/applications/${id}/withdraw`, null);
  }

  savedJobs(page: number, size = 20): Observable<PageResponse<PublicJobSummary>> {
    return this.http.get<PageResponse<PublicJobSummary>>('/api/me/saved-jobs', { params: params({ page, size }) });
  }
  saveJob(jobId: number): Observable<void> {
    return this.http.put<void>(`/api/me/saved-jobs/${jobId}`, null);
  }
  unsaveJob(jobId: number): Observable<void> {
    return this.http.delete<void>(`/api/me/saved-jobs/${jobId}`);
  }
}

// /api/me/** for an EMPLOYER
@Injectable({ providedIn: 'root' })
export class EmployerApi {
  private readonly http = inject(HttpClient);

  company(): Observable<Company> {
    return this.http.get<Company>('/api/me/company');
  }
  updateCompany(body: CompanyRequest): Observable<Company> {
    return this.http.put<Company>('/api/me/company', body);
  }
  uploadLogo(file: File): Observable<Company> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<Company>('/api/me/company/logo', form);
  }

  jobs(status: JobStatus | '', page: number, sort: string, size = 20): Observable<PageResponse<JobSummary>> {
    return this.http.get<PageResponse<JobSummary>>('/api/me/jobs', { params: params({ status, page, size, sort }) });
  }
  job(id: number): Observable<Job> {
    return this.http.get<Job>(`/api/me/jobs/${id}`);
  }
  createJob(body: JobRequest): Observable<Job> {
    return this.http.post<Job>('/api/me/jobs', body);
  }
  updateJob(id: number, body: JobRequest): Observable<Job> {
    return this.http.put<Job>(`/api/me/jobs/${id}`, body);
  }
  publish(id: number): Observable<Job> {
    return this.http.post<Job>(`/api/me/jobs/${id}/publish`, null);
  }
  close(id: number): Observable<Job> {
    return this.http.post<Job>(`/api/me/jobs/${id}/close`, null);
  }

  applicants(
    jobId: number,
    status: ApplicationStatus | '',
    page: number,
    sort: string,
    size = 20,
  ): Observable<PageResponse<EmployerApplication>> {
    return this.http.get<PageResponse<EmployerApplication>>(`/api/me/jobs/${jobId}/applications`, {
      params: params({ status, page, size, sort }),
    });
  }
  changeStatus(id: number, status: ApplicationStatus, note: string | null): Observable<EmployerApplication> {
    return this.http.post<EmployerApplication>(`/api/me/applications/${id}/status`, { status, note });
  }
  notes(id: number): Observable<Note[]> {
    return this.http.get<Note[]>(`/api/me/applications/${id}/notes`);
  }
  addNote(id: number, body: string): Observable<Note> {
    return this.http.post<Note>(`/api/me/applications/${id}/notes`, { body });
  }
}
