import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { CandidateApi } from './api.service';

// Which jobs the candidate saved, so every job card can show a full or empty heart.
// The backend has no "is this job saved?" call: we load the ids once (first 100 saved jobs).
@Injectable({ providedIn: 'root' })
export class SavedJobsStore {
  private readonly api = inject(CandidateApi);
  private readonly auth = inject(AuthService);

  private readonly ids = signal<ReadonlySet<number>>(new Set());
  private loadedFor: string | null = null; // the user id the ids belong to

  load(): void {
    const userId = this.auth.payload()?.sub ?? null;
    if (this.auth.role() !== 'CANDIDATE' || userId === null || this.loadedFor === userId) {
      return;
    }
    this.loadedFor = userId;
    this.api.savedJobs(0, 100).subscribe({
      next: (page) => this.ids.set(new Set(page.items.map((j) => j.id))),
      error: () => (this.loadedFor = null),
    });
  }

  isSaved(jobId: number): boolean {
    return this.ids().has(jobId);
  }

  toggle(jobId: number): Observable<void> {
    const saved = this.isSaved(jobId);
    const call = saved ? this.api.unsaveJob(jobId) : this.api.saveJob(jobId);
    return call.pipe(
      tap(() => {
        const next = new Set(this.ids());
        if (saved) {
          next.delete(jobId);
        } else {
          next.add(jobId);
        }
        this.ids.set(next);
      }),
    );
  }
}
