import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { CandidateApi, PublicApi } from '../../core/api/api.service';
import { APPLICATION_STATUSES, CONTRACT_TYPES, LEVELS, WORK_MODES, salaryText } from '../../core/api/labels';
import { CvDocument } from '../../core/api/models';
import { SavedJobsStore } from '../../core/api/saved-jobs.store';
import { errorMessage } from '../../core/auth/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { formatBytes, formatDate, timeAgo } from '../../shared/format';
import { CompanyLogoComponent } from '../../shared/ui/company-logo.component';
import { ModalComponent } from '../../shared/ui/modal.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /jobs/:id — the job, and the Apply button
@Component({
  selector: 'app-job-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent, CompanyLogoComponent, ModalComponent],
  template: `
    <a routerLink="/jobs" class="mb-6 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
      <app-icon name="chevron-left" class="size-4" /> All jobs
    </a>

    @if (job.isLoading()) {
      <div class="card h-64 animate-pulse bg-stone-100/60"></div>
    } @else if (job.error()) {
      <div class="alert-error" role="alert">{{ loadError() }}</div>
    } @else if (job.hasValue()) {
      @let j = job.value();
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem]">
        <article class="card flex flex-col gap-6 p-6 sm:p-8">
          <header class="flex flex-row gap-4">
            <app-company-logo [name]="j.companyName" [url]="j.companyLogoUrl" class="size-16" [size]="64" />
            <div class="flex flex-col gap-1">
              <h1 class="text-2xl font-semibold tracking-tight text-stone-900">{{ j.title }}</h1>
              <a [routerLink]="['/companies', j.companySlug]" class="link w-fit text-sm text-stone-600">{{ j.companyName }}</a>
              <div class="mt-1 flex flex-row flex-wrap gap-x-4 gap-y-1 text-sm text-stone-500">
                @if (j.location) {
                  <span class="flex items-center gap-1"><app-icon name="map-pin" class="size-4" /> {{ j.location }}</span>
                }
                @if (j.publishedAt) {
                  <span class="flex items-center gap-1"><app-icon name="clock" class="size-4" /> Posted {{ ago(j.publishedAt) }}</span>
                }
              </div>
            </div>
          </header>

          <div class="flex flex-row flex-wrap gap-2">
            <span class="badge badge-brand">{{ modes[j.workMode] }}</span>
            <span class="badge badge-stone">{{ contract[j.contractType] }}</span>
            @if (j.experienceLevel) {
              <span class="badge badge-stone">{{ levels[j.experienceLevel] }}</span>
            }
            @if (j.categoryName) {
              <span class="badge badge-stone">{{ j.categoryName }}</span>
            }
          </div>

          <section class="flex flex-col gap-3">
            <h2 class="text-base font-semibold text-stone-900">About the job</h2>
            <p class="text-sm leading-relaxed whitespace-pre-line text-stone-700">{{ j.description }}</p>
          </section>

          @if (j.skills.length) {
            <section class="flex flex-col gap-3">
              <h2 class="text-base font-semibold text-stone-900">Skills</h2>
              <ul class="flex flex-row flex-wrap gap-2">
                @for (s of j.skills; track s.skillId) {
                  <li class="chip" [class.border-brand-200]="s.required" [class.bg-brand-50]="s.required" [class.text-brand-800]="s.required">
                    {{ s.name }}
                    @if (s.required) { <span class="text-[10px] uppercase">required</span> }
                  </li>
                }
              </ul>
            </section>
          }

          @if (j.companyAbout) {
            <section class="flex flex-col gap-3 border-t border-stone-100 pt-6">
              <h2 class="text-base font-semibold text-stone-900">About {{ j.companyName }}</h2>
              <p class="text-sm leading-relaxed whitespace-pre-line text-stone-700">{{ j.companyAbout }}</p>
            </section>
          }
        </article>

        <!-- apply box -->
        <aside class="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div class="card flex flex-col gap-4 p-5">
            @if (salary()) {
              <div class="flex flex-col">
                <span class="text-xs text-stone-500">Salary</span>
                <span class="text-lg font-semibold text-stone-900">{{ salary() }}</span>
              </div>
            }
            @if (j.closesAt) {
              <div class="flex flex-col">
                <span class="text-xs text-stone-500">Apply before</span>
                <span class="text-sm font-medium text-stone-900">{{ date(j.closesAt) }}</span>
              </div>
            }

            @switch (auth.role()) {
              @case ('CANDIDATE') {
                @if (myApplication(); as app) {
                  <div class="alert-success">
                    <app-icon name="check" class="size-4" />
                    <span>You applied {{ ago(app.createdAt) }} · <span class="badge" [class]="statuses[app.status].badge">{{ statuses[app.status].label }}</span></span>
                  </div>
                  <a routerLink="/candidate/applications" class="btn-secondary">See my applications</a>
                } @else {
                  <button type="button" class="btn-primary" (click)="openApply()">Apply now</button>
                }
                <button type="button" class="btn-secondary" (click)="toggleSave()">
                  <app-icon name="heart" class="size-4" [filled]="saved.isSaved(j.id)" [class.text-rose-500]="saved.isSaved(j.id)" />
                  {{ saved.isSaved(j.id) ? 'Saved' : 'Save job' }}
                </button>
              }
              @case ('EMPLOYER') {
                <p class="text-sm text-stone-500">You're signed in as an employer. Candidates apply from this page.</p>
              }
              @default {
                <a [routerLink]="['/auth/login']" [queryParams]="{ returnUrl: '/jobs/' + j.id }" class="btn-primary">Sign in to apply</a>
                <p class="text-center text-xs text-stone-500">
                  New here? <a routerLink="/auth/login" class="link text-brand-700">Try the candidate demo account</a>
                </p>
              }
            }
          </div>
        </aside>
      </div>

      @if (applying()) {
        <app-modal [title]="'Apply to ' + j.title" [wide]="true" (closed)="applying.set(false)">
          @if (cvs().length === 0) {
            <div class="flex flex-col gap-3">
              <p class="text-sm text-stone-600">You need a CV to apply. Upload one (PDF or Word, 10 MB max):</p>
              <input type="file" accept=".pdf,.doc,.docx" class="field-input" (change)="uploadCv($event)" [disabled]="uploading()" />
              @if (uploading()) {
                <p class="field-hint">Uploading…</p>
              }
            </div>
          } @else {
            <fieldset class="flex flex-col gap-2">
              <legend class="field-label mb-2">Which CV?</legend>
              @for (cv of cvs(); track cv.id) {
                <label class="flex cursor-pointer flex-row items-center gap-3 rounded-lg border p-3 transition-colors"
                  [class]="cvId() === cv.id ? 'border-brand-600 bg-brand-50/50' : 'border-stone-200 hover:border-stone-300'">
                  <input type="radio" name="cv" class="accent-brand-600" [checked]="cvId() === cv.id" (change)="cvId.set(cv.id)" />
                  <app-icon name="file-text" class="size-5 text-stone-400" />
                  <span class="flex min-w-0 flex-1 flex-col">
                    <span class="truncate text-sm font-medium text-stone-900">{{ cv.label }}</span>
                    <span class="truncate text-xs text-stone-500">{{ cv.originalName }} · {{ bytes(cv.sizeBytes) }}</span>
                  </span>
                  @if (cv.isDefault) {
                    <span class="badge badge-brand">Default</span>
                  }
                </label>
              }
            </fieldset>

            <div class="flex flex-col gap-1.5">
              <label for="cover" class="field-label">Cover letter <span class="font-normal text-stone-400">(optional)</span></label>
              <textarea id="cover" rows="6" class="field-input" maxlength="5000" [(ngModel)]="coverLetter"
                placeholder="Why this job, in a few lines…"></textarea>
              <p class="field-hint text-right">{{ coverLetter().length }} / 5000</p>
            </div>

            @if (applyError()) {
              <p class="alert-error" role="alert">{{ applyError() }}</p>
            }

            <div class="flex flex-row justify-end gap-2">
              <button type="button" class="btn-ghost" (click)="applying.set(false)">Cancel</button>
              <button type="button" class="btn-dark" [disabled]="sending()" (click)="apply()">
                @if (sending()) { <span class="spinner"></span> }
                Send application
              </button>
            </div>
          }
        </app-modal>
      }
    }
  `,
})
export class JobDetailComponent {
  private readonly publicApi = inject(PublicApi);
  private readonly candidateApi = inject(CandidateApi);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly saved = inject(SavedJobsStore);

  readonly id = input.required<string>(); // route param

  protected readonly modes = WORK_MODES;
  protected readonly contract = CONTRACT_TYPES;
  protected readonly levels = LEVELS;
  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly ago = timeAgo;
  protected readonly date = formatDate;
  protected readonly bytes = formatBytes;

  protected readonly job = rxResource({
    params: () => Number(this.id()),
    stream: ({ params }) => this.publicApi.job(params),
  });
  protected readonly loadError = computed(() => errorMessage(this.job.error()));
  protected readonly salary = computed(() => {
    const j = this.job.value();
    return j ? salaryText(j.salaryMin, j.salaryMax, j.currency) : null;
  });

  // did I already apply? (the first 100 applications are enough for that)
  private readonly applications = rxResource({
    params: () => (this.auth.role() === 'CANDIDATE' ? Number(this.id()) : undefined),
    stream: ({ params }) =>
      params === undefined ? of([]) : this.candidateApi.applications('', 0, 100).pipe(map((p) => p.items)),
  });
  protected readonly myApplication = computed(() =>
    (this.applications.value() ?? []).find((a) => a.jobId === Number(this.id()) && a.status !== 'WITHDRAWN'),
  );

  // the apply dialog
  protected readonly applying = signal(false);
  protected readonly cvs = signal<CvDocument[]>([]);
  protected readonly cvId = signal<number | null>(null);
  protected readonly coverLetter = signal('');
  protected readonly sending = signal(false);
  protected readonly uploading = signal(false);
  protected readonly applyError = signal<string | null>(null);

  constructor() {
    this.saved.load();
  }

  protected openApply(): void {
    this.applyError.set(null);
    this.candidateApi.cvs().subscribe({
      next: (cvs) => {
        this.setCvs(cvs);
        this.applying.set(true);
      },
      error: (err) => this.toasts.error(err),
    });
  }

  private setCvs(cvs: CvDocument[]): void {
    this.cvs.set(cvs);
    this.cvId.set((cvs.find((c) => c.isDefault) ?? cvs[0])?.id ?? null);
  }

  protected uploadCv(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }
    this.uploading.set(true);
    const label = file.name.replace(/\.[^.]+$/, '').slice(0, 100);
    this.candidateApi.uploadCv(file, label).subscribe({
      next: (cv) => {
        this.uploading.set(false);
        this.setCvs([cv]);
      },
      error: (err) => {
        this.uploading.set(false);
        this.toasts.error(err);
      },
    });
  }

  protected apply(): void {
    this.sending.set(true);
    this.applyError.set(null);
    const letter = this.coverLetter().trim() || null;
    this.candidateApi.apply(Number(this.id()), this.cvId(), letter).subscribe({
      next: () => {
        this.sending.set(false);
        this.applying.set(false);
        this.toasts.success('Application sent. Good luck!');
        this.applications.reload();
      },
      error: (err) => {
        this.sending.set(false);
        this.applyError.set(errorMessage(err));
      },
    });
  }

  protected toggleSave(): void {
    const id = Number(this.id());
    const wasSaved = this.saved.isSaved(id);
    this.saved.toggle(id).subscribe({
      next: () => this.toasts.success(wasSaved ? 'Removed from saved jobs' : 'Job saved'),
      error: (err) => this.toasts.error(err),
    });
  }
}
