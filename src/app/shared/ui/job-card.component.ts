import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRACT_TYPES, LEVELS, WORK_MODES, salaryText } from '../../core/api/labels';
import { PublicJobSummary } from '../../core/api/models';
import { SavedJobsStore } from '../../core/api/saved-jobs.store';
import { AuthService } from '../../core/auth/auth.service';
import { IconComponent } from '../icon/icon.component';
import { timeAgo } from '../format';
import { CompanyLogoComponent } from './company-logo.component';
import { ToastService } from './toasts.component';

// One job in a list: the public search and the candidate's saved jobs
@Component({
  selector: 'app-job-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, CompanyLogoComponent],
  template: `
    @let j = job();
    <article class="card group relative flex flex-row gap-4 p-5 transition-shadow hover:shadow-md">
      <app-company-logo [name]="j.companyName" [url]="j.companyLogoUrl" class="size-12" />
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <div class="flex flex-col gap-0.5">
          <h3 class="text-base font-semibold text-stone-900">
            <!-- the whole card is clickable through this link's ::after -->
            <a [routerLink]="['/jobs', j.id]" class="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none group-focus-within:underline">
              {{ j.title }}
            </a>
          </h3>
          <p class="text-sm text-stone-600">{{ j.companyName }}</p>
        </div>
        <div class="flex flex-row flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
          @if (j.location) {
            <span class="flex items-center gap-1"><app-icon name="map-pin" class="size-3.5" /> {{ j.location }}</span>
          }
          <span class="flex items-center gap-1"><app-icon name="briefcase" class="size-3.5" /> {{ contract[j.contractType] }}</span>
          @if (j.publishedAt) {
            <span class="flex items-center gap-1"><app-icon name="clock" class="size-3.5" /> {{ ago(j.publishedAt) }}</span>
          }
        </div>
        <div class="flex flex-row flex-wrap items-center gap-2">
          <span class="badge badge-brand">{{ modes[j.workMode] }}</span>
          @if (j.experienceLevel) {
            <span class="badge badge-stone">{{ levels[j.experienceLevel] }}</span>
          }
          @if (j.categoryName) {
            <span class="badge badge-stone">{{ j.categoryName }}</span>
          }
          @if (salary()) {
            <span class="badge badge-green">{{ salary() }}</span>
          }
        </div>
      </div>
      @if (isCandidate()) {
        <button type="button" class="icon-btn relative z-10 self-start"
          [class.text-rose-500]="saved.isSaved(j.id)"
          [attr.aria-label]="saved.isSaved(j.id) ? 'Remove from saved jobs' : 'Save this job'"
          [attr.aria-pressed]="saved.isSaved(j.id)" (click)="toggleSave()">
          <app-icon name="heart" class="size-5" [filled]="saved.isSaved(j.id)" />
        </button>
      }
    </article>
  `,
})
export class JobCardComponent {
  readonly job = input.required<PublicJobSummary>();

  protected readonly saved = inject(SavedJobsStore);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);

  protected readonly modes = WORK_MODES;
  protected readonly contract = CONTRACT_TYPES;
  protected readonly levels = LEVELS;
  protected readonly ago = timeAgo;

  protected readonly isCandidate = computed(() => this.auth.role() === 'CANDIDATE');
  protected readonly salary = computed(() => {
    const j = this.job();
    return salaryText(j.salaryMin, j.salaryMax, j.currency);
  });

  protected toggleSave(): void {
    const wasSaved = this.saved.isSaved(this.job().id);
    this.saved.toggle(this.job().id).subscribe({
      next: () => this.toasts.success(wasSaved ? 'Removed from saved jobs' : 'Job saved'),
      error: (err) => this.toasts.error(err),
    });
  }
}
