import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CandidateApi } from '../../core/api/api.service';
import { SavedJobsStore } from '../../core/api/saved-jobs.store';
import { errorMessage } from '../../core/auth/api-error';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { JobCardComponent } from '../../shared/ui/job-card.component';
import { PagerComponent } from '../../shared/ui/pager.component';

// /candidate/saved — a job un-saved here stays in the list (greyed heart) until the next visit,
// so a wrong click can be undone at once
@Component({
  selector: 'app-saved-jobs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, JobCardComponent, EmptyStateComponent, PagerComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-col gap-1">
        <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Saved jobs</h1>
        <p class="text-sm text-stone-500">Jobs you kept for later.</p>
      </header>

      @if (jobs.isLoading() && !jobs.hasValue()) {
        <div class="card h-40 animate-pulse bg-stone-100/60"></div>
      } @else if (jobs.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (jobs.hasValue() && jobs.value().items.length === 0) {
        <app-empty-state icon="heart" title="Nothing saved yet" text="Tap the heart on a job to keep it here.">
          <a routerLink="/jobs" class="btn-dark">Browse jobs</a>
        </app-empty-state>
      } @else if (jobs.hasValue()) {
        <div class="flex flex-col gap-3">
          @for (job of jobs.value().items; track job.id) {
            <app-job-card [job]="job" />
          }
        </div>
        <app-pager [page]="jobs.value().page" [totalPages]="jobs.value().totalPages" [totalItems]="jobs.value().totalItems" (pageChange)="page.set($event)" />
      }
    </div>
  `,
})
export class SavedJobsComponent {
  private readonly api = inject(CandidateApi);
  protected readonly page = signal(0);
  protected readonly jobs = rxResource({
    params: () => this.page(),
    stream: ({ params }) => this.api.savedJobs(params),
  });
  protected readonly error = computed(() => errorMessage(this.jobs.error()));

  constructor() {
    inject(SavedJobsStore).load();
  }
}
