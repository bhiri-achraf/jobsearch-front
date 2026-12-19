import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EmployerApi } from '../../core/api/api.service';
import { CONTRACT_TYPES, JOB_STATUSES, WORK_MODES, entries } from '../../core/api/labels';
import { JobStatus, JobSummary } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { formatDate } from '../../shared/format';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PagerComponent } from '../../shared/ui/pager.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /employer/jobs — my company's jobs, with publish / close
@Component({
  selector: 'app-my-jobs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent, EmptyStateComponent, PagerComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Jobs</h1>
          <p class="text-sm text-stone-500">Write a draft, publish it, then review who applied.</p>
        </div>
        <div class="flex flex-row gap-2">
          <select class="filter-select" aria-label="Filter by status" [ngModel]="status()" (ngModelChange)="status.set($event); page.set(0)">
            <option value="">All statuses</option>
            @for (s of statusList; track s.key) {
              <option [value]="s.key">{{ s.value.label }}</option>
            }
          </select>
          <a routerLink="/employer/jobs/new" class="btn-dark"><app-icon name="plus" class="size-4" /> New job</a>
        </div>
      </header>

      @if (jobs.isLoading() && !jobs.hasValue()) {
        <div class="card h-40 animate-pulse bg-stone-100/60"></div>
      } @else if (jobs.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (jobs.hasValue() && jobs.value().items.length === 0) {
        <app-empty-state icon="briefcase" title="No jobs yet" text="Create your first job offer: it starts as a draft only you can see.">
          <a routerLink="/employer/jobs/new" class="btn-dark">New job</a>
        </app-empty-state>
      } @else if (jobs.hasValue()) {
        <div class="card overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th class="hidden md:table-cell">Type</th>
                <th class="hidden sm:table-cell">Published</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (j of jobs.value().items; track j.id) {
                <tr>
                  <td>
                    <a [routerLink]="['/employer/jobs', j.id, 'applicants']" class="link">{{ j.title }}</a>
                    <div class="text-xs text-stone-500">{{ j.location || '—' }}</div>
                  </td>
                  <td><span class="badge" [class]="statuses[j.status].badge">{{ statuses[j.status].label }}</span></td>
                  <td class="hidden text-xs md:table-cell">{{ modes[j.workMode] }} · {{ contracts[j.contractType] }}</td>
                  <td class="hidden text-xs sm:table-cell">{{ date(j.publishedAt) || '—' }}</td>
                  <td>
                    <div class="flex flex-row items-center justify-end gap-1">
                      <a [routerLink]="['/employer/jobs', j.id, 'applicants']" class="btn-ghost px-2.5" title="Applicants">
                        <app-icon name="customers" class="size-4" /><span class="hidden lg:inline">Applicants</span>
                      </a>
                      @if (j.status === 'DRAFT' || j.status === 'PUBLISHED') {
                        <a [routerLink]="['/employer/jobs', j.id, 'edit']" class="icon-btn size-9" aria-label="Edit"><app-icon name="pencil" class="size-4" /></a>
                      }
                      @if (j.status === 'DRAFT') {
                        <button type="button" class="btn-secondary" [disabled]="busy() === j.id" (click)="publish(j)">Publish</button>
                      }
                      @if (j.status === 'PUBLISHED') {
                        <a [routerLink]="['/jobs', j.id]" class="icon-btn size-9" aria-label="See public page"><app-icon name="eye" class="size-4" /></a>
                        <button type="button" class="btn-secondary" [disabled]="busy() === j.id" (click)="close(j)">Close</button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [page]="jobs.value().page" [totalPages]="jobs.value().totalPages" [totalItems]="jobs.value().totalItems" (pageChange)="page.set($event)" />
      }
    </div>
  `,
})
export class MyJobsComponent {
  private readonly api = inject(EmployerApi);
  private readonly toasts = inject(ToastService);

  protected readonly statuses = JOB_STATUSES;
  protected readonly statusList = entries(JOB_STATUSES);
  protected readonly modes = WORK_MODES;
  protected readonly contracts = CONTRACT_TYPES;
  protected readonly date = formatDate;

  protected readonly status = signal<JobStatus | ''>('');
  protected readonly page = signal(0);
  protected readonly busy = signal<number | null>(null);

  protected readonly jobs = rxResource({
    params: () => ({ status: this.status(), page: this.page() }),
    stream: ({ params }) => this.api.jobs(params.status, params.page, 'createdAt,desc'),
  });
  protected readonly error = computed(() => errorMessage(this.jobs.error()));

  protected publish(j: JobSummary): void {
    this.run(j, this.api.publish(j.id), `"${j.title}" is live`);
  }

  protected close(j: JobSummary): void {
    if (confirm(`Close "${j.title}"? Candidates won't be able to apply anymore.`)) {
      this.run(j, this.api.close(j.id), `"${j.title}" is closed`);
    }
  }

  private run(j: JobSummary, call: ReturnType<EmployerApi['publish']>, message: string): void {
    this.busy.set(j.id);
    call.subscribe({
      next: () => {
        this.busy.set(null);
        this.toasts.success(message);
        this.jobs.reload();
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(err);
      },
    });
  }
}
