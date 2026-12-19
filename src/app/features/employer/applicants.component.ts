import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { EmployerApi, PublicApi } from '../../core/api/api.service';
import { APPLICATION_STATUSES, JOB_STATUSES, RECRUITER_NEXT, entries } from '../../core/api/labels';
import { ApplicationStatus, EmployerApplication } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { initials, saveBlob, timeAgo } from '../../shared/format';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PagerComponent } from '../../shared/ui/pager.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /employer/jobs/:id/applicants — the list on the left, the selected applicant on the right
@Component({
  selector: 'app-applicants',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent, EmptyStateComponent, PagerComponent],
  template: `
    <a routerLink="/employer/jobs" class="mb-6 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
      <app-icon name="chevron-left" class="size-4" /> Jobs
    </a>

    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="flex flex-row flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight text-stone-900">
            {{ job.value()?.title ?? 'Applicants' }}
            @if (job.value(); as j) {
              <span class="badge" [class]="jobStatuses[j.status].badge">{{ jobStatuses[j.status].label }}</span>
            }
          </h1>
          <p class="text-sm text-stone-500">Applicants · newest first, or best AI match first.</p>
        </div>
        <div class="flex flex-row gap-2">
          <select class="filter-select" aria-label="Filter by status" [ngModel]="status()" (ngModelChange)="status.set($event); page.set(0)">
            <option value="">All statuses</option>
            @for (s of statusList; track s.key) {
              <option [value]="s.key">{{ s.value.label }}</option>
            }
          </select>
          <select class="filter-select" aria-label="Sort" [ngModel]="sort()" (ngModelChange)="sort.set($event); page.set(0)">
            <option value="createdAt,desc">Newest</option>
            <option value="createdAt,asc">Oldest</option>
            <option value="aiScore,desc">Best AI score</option>
          </select>
        </div>
      </header>

      @if (apps.isLoading() && !apps.hasValue()) {
        <div class="card h-48 animate-pulse bg-stone-100/60"></div>
      } @else if (apps.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (apps.hasValue() && apps.value().items.length === 0) {
        <app-empty-state icon="customers" title="No applicants yet"
          [text]="status() ? 'Nobody with this status.' : 'When candidates apply, they show up here.'" />
      } @else if (apps.hasValue()) {
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-[22rem_1fr]">
          <!-- list -->
          <div class="flex flex-col gap-3">
            <ul class="card divide-y divide-stone-100 overflow-hidden">
              @for (a of apps.value().items; track a.id) {
                <li>
                  <button type="button" class="flex w-full cursor-pointer flex-row items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-stone-50"
                    [class.bg-brand-50]="selected()?.id === a.id" [attr.aria-current]="selected()?.id === a.id" (click)="select(a)">
                    <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-700">{{ initials(a.candidateName) }}</span>
                    <span class="flex min-w-0 flex-1 flex-col">
                      <span class="truncate text-sm font-medium text-stone-900">{{ a.candidateName }}</span>
                      <span class="truncate text-xs text-stone-500">{{ a.candidateHeadline || a.candidateEmail }}</span>
                    </span>
                    <span class="flex flex-col items-end gap-1">
                      <span class="badge" [class]="statuses[a.status].badge">{{ statuses[a.status].label }}</span>
                      @if (a.aiScore !== null) {
                        <span class="text-[11px] font-medium" [class]="scoreColor(a.aiScore)">{{ a.aiScore }}% match</span>
                      }
                    </span>
                  </button>
                </li>
              }
            </ul>
            <app-pager [page]="apps.value().page" [totalPages]="apps.value().totalPages" [totalItems]="apps.value().totalItems" (pageChange)="page.set($event)" />
          </div>

          <!-- detail -->
          @if (selected(); as a) {
            <article class="card flex flex-col lg:sticky lg:top-24 lg:self-start">
              <header class="flex flex-row items-start gap-4 border-b border-stone-100 p-5">
                <span class="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">{{ initials(a.candidateName) }}</span>
                <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <h2 class="text-lg font-semibold text-stone-900">{{ a.candidateName }}</h2>
                  @if (a.candidateHeadline) { <p class="text-sm text-stone-600">{{ a.candidateHeadline }}</p> }
                  <div class="mt-1 flex flex-row flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">
                    <a [href]="'mailto:' + a.candidateEmail" class="flex items-center gap-1 hover:text-stone-900"><app-icon name="mail" class="size-3.5" /> {{ a.candidateEmail }}</a>
                    @if (a.candidateLocation) { <span class="flex items-center gap-1"><app-icon name="map-pin" class="size-3.5" /> {{ a.candidateLocation }}</span> }
                    <span class="flex items-center gap-1"><app-icon name="clock" class="size-3.5" /> Applied {{ ago(a.appliedAt) }}</span>
                  </div>
                </div>
                <div class="flex flex-col items-end gap-2">
                  <span class="badge" [class]="statuses[a.status].badge">{{ statuses[a.status].label }}</span>
                  <a [routerLink]="['/employer/applications', a.id]" class="link text-xs text-brand-700">Open full page</a>
                </div>
              </header>

              <div class="flex flex-col gap-6 p-5">
                <!-- CV + AI -->
                <div class="flex flex-row flex-wrap gap-3">
                  <button type="button" class="btn-secondary" [disabled]="downloading()" (click)="downloadCv(a)">
                    <app-icon name="download" class="size-4" /> {{ a.cvFileName }}
                  </button>
                  <span class="flex flex-row items-center gap-2 rounded-lg border border-stone-200 px-3 text-sm">
                    <app-icon name="sparkles" class="size-4 text-amber-500" />
                    @switch (a.aiStatus) {
                      @case ('DONE') { AI match <strong [class]="scoreColor(a.aiScore)">{{ a.aiScore }}%</strong> }
                      @case ('PENDING') { <span class="text-stone-500">AI score pending</span> }
                      @case ('FAILED') { <span class="text-stone-500">AI score failed</span> }
                      @default { <span class="text-stone-500">No AI score</span> }
                    }
                  </span>
                </div>

                <section class="flex flex-col gap-2">
                  <h3 class="text-sm font-semibold text-stone-900">Cover letter</h3>
                  @if (a.coverLetter) {
                    <p class="rounded-lg bg-stone-50 p-4 text-sm leading-relaxed whitespace-pre-line text-stone-700">{{ a.coverLetter }}</p>
                  } @else {
                    <p class="text-sm text-stone-500">No cover letter.</p>
                  }
                </section>

                <a [routerLink]="['/employer/applications', a.id]" class="btn-secondary self-start">
                  <app-icon name="layers" class="size-4" /> Test, interviews, profile and AI details
                </a>

                <!-- move to the next step -->
                <section class="flex flex-col gap-3">
                  <h3 class="text-sm font-semibold text-stone-900">Status</h3>
                  @if (next().length) {
                    <textarea rows="2" class="field-input" maxlength="1000" placeholder="Note for the history (optional)" [(ngModel)]="statusNote"></textarea>
                    <div class="flex flex-row flex-wrap gap-2">
                      @for (s of next(); track s) {
                        <button type="button" [class]="s === 'REJECTED' ? 'btn-danger' : 'btn-dark'"
                          [disabled]="moving() || (s === 'ASSESSMENT' && !job.value()?.assessmentId)"
                          [title]="s === 'ASSESSMENT' && !job.value()?.assessmentId ? 'Attach a test to the job first' : ''" (click)="move(a, s)">
                          {{ s === 'REJECTED' ? 'Reject' : s === 'ASSESSMENT' ? 'Send the test' : 'Move to ' + statuses[s].label.toLowerCase() }}
                        </button>
                      }
                    </div>
                  } @else {
                    <p class="text-sm text-stone-500">This application is {{ statuses[a.status].label.toLowerCase() }}: no next step.</p>
                  }
                </section>

                <!-- notes -->
                <section class="flex flex-col gap-3 border-t border-stone-100 pt-5">
                  <h3 class="flex flex-row items-center gap-2 text-sm font-semibold text-stone-900">
                    <app-icon name="message-square" class="size-4" /> Team notes
                    <span class="font-normal text-stone-400">(the candidate never sees them)</span>
                  </h3>
                  @if (notes.isLoading()) {
                    <div class="h-12 animate-pulse rounded-lg bg-stone-100/60"></div>
                  } @else {
                    @for (n of notes.value() ?? []; track n.id) {
                      <div class="flex flex-col gap-1 rounded-lg bg-amber-50/60 p-3">
                        <p class="text-sm whitespace-pre-line text-stone-800">{{ n.body }}</p>
                        <span class="text-[11px] text-stone-500">{{ n.authorEmail ?? 'Deleted user' }} · {{ ago(n.createdAt) }}</span>
                      </div>
                    } @empty {
                      <p class="text-sm text-stone-500">No notes yet.</p>
                    }
                  }
                  <form class="flex flex-col gap-2" (ngSubmit)="addNote(a)">
                    <label for="note" class="sr-only">New note</label>
                    <textarea id="note" name="note" rows="2" class="field-input" maxlength="5000" placeholder="Write a note for your team…" [(ngModel)]="noteText"></textarea>
                    <button type="submit" class="btn-secondary self-end" [disabled]="!noteText().trim() || addingNote()">Add note</button>
                  </form>
                </section>
              </div>
            </article>
          } @else {
            <div class="card hidden items-center justify-center p-10 text-sm text-stone-500 lg:flex">Pick an applicant to see the details.</div>
          }
        </div>
      }
    </div>
  `,
})
export class ApplicantsComponent {
  private readonly api = inject(EmployerApi);
  private readonly files = inject(PublicApi);
  private readonly toasts = inject(ToastService);

  readonly id = input.required<string>(); // the job id

  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly statusList = entries(APPLICATION_STATUSES);
  protected readonly jobStatuses = JOB_STATUSES;
  protected readonly initials = initials;
  protected readonly ago = timeAgo;

  protected readonly status = signal<ApplicationStatus | ''>('');
  protected readonly sort = signal('createdAt,desc');
  protected readonly page = signal(0);

  protected readonly job = rxResource({
    params: () => Number(this.id()),
    stream: ({ params }) => this.api.job(params),
  });

  protected readonly apps = rxResource({
    params: () => ({ jobId: Number(this.id()), status: this.status(), page: this.page(), sort: this.sort() }),
    stream: ({ params }) => this.api.applicants(params.jobId, params.status, params.page, params.sort),
  });
  protected readonly error = computed(() => errorMessage(this.apps.error()));

  // the selected applicant: kept when the list reloads, the first one otherwise (on large screens)
  private readonly selectedId = signal<number | null>(null);
  protected readonly selected = computed(() => {
    const items = this.apps.value()?.items ?? [];
    return items.find((a) => a.id === this.selectedId()) ?? (window.innerWidth >= 1024 ? items[0] : undefined) ?? null;
  });
  protected readonly next = computed(() => {
    const a = this.selected();
    return a ? RECRUITER_NEXT[a.status] : [];
  });

  protected readonly notes = rxResource({
    params: () => this.selected()?.id,
    stream: ({ params }) => (params === undefined ? of([]) : this.api.notes(params)),
  });

  protected readonly statusNote = linkedSignal({ source: () => this.selected()?.id, computation: () => '' });
  protected readonly noteText = linkedSignal({ source: () => this.selected()?.id, computation: () => '' });
  protected readonly moving = signal(false);
  protected readonly addingNote = signal(false);
  protected readonly downloading = signal(false);

  protected select(a: EmployerApplication): void {
    this.selectedId.set(a.id);
  }

  protected scoreColor(score: number | null): string {
    if (score === null) return 'text-stone-500';
    return score >= 75 ? 'text-emerald-700' : score >= 50 ? 'text-amber-700' : 'text-red-700';
  }

  protected move(a: EmployerApplication, to: ApplicationStatus): void {
    if (to === 'REJECTED' && !confirm(`Reject ${a.candidateName}? This is final.`)) {
      return;
    }
    this.moving.set(true);
    this.api.changeStatus(a.id, to, this.statusNote().trim() || null).subscribe({
      next: () => {
        this.moving.set(false);
        this.selectedId.set(a.id);
        this.toasts.success(`${a.candidateName}: ${this.statuses[to].label.toLowerCase()}`);
        this.apps.reload();
        this.notes.reload();
      },
      error: (err) => {
        this.moving.set(false);
        this.toasts.error(err);
      },
    });
  }

  protected addNote(a: EmployerApplication): void {
    const body = this.noteText().trim();
    if (!body) return;
    this.addingNote.set(true);
    this.api.addNote(a.id, body).subscribe({
      next: () => {
        this.addingNote.set(false);
        this.noteText.set('');
        this.notes.reload();
      },
      error: (err) => {
        this.addingNote.set(false);
        this.toasts.error(err);
      },
    });
  }

  protected downloadCv(a: EmployerApplication): void {
    this.downloading.set(true);
    this.files.download(a.cvUrl).subscribe({
      next: (blob) => {
        this.downloading.set(false);
        saveBlob(blob, a.cvFileName);
      },
      error: (err) => {
        this.downloading.set(false);
        this.toasts.error(err);
      },
    });
  }
}
