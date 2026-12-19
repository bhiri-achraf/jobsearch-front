import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CandidateApi } from '../../core/api/api.service';
import { APPLICATION_STATUSES, canWithdraw, entries } from '../../core/api/labels';
import { Application, ApplicationStatus } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { formatDate, timeAgo } from '../../shared/format';
import { CompanyLogoComponent } from '../../shared/ui/company-logo.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { ModalComponent } from '../../shared/ui/modal.component';
import { PagerComponent } from '../../shared/ui/pager.component';
import { ToastService } from '../../shared/ui/toasts.component';

// The steps a candidate sees on each application
const STEPS: ApplicationStatus[] = ['SUBMITTED', 'SHORTLISTED', 'INTERVIEW', 'OFFER', 'HIRED'];

// /candidate/applications
@Component({
  selector: 'app-applications',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, CompanyLogoComponent, EmptyStateComponent, ModalComponent, PagerComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">My applications</h1>
          <p class="text-sm text-stone-500">Follow each application, from sent to hired.</p>
        </div>
        <select class="filter-select" aria-label="Filter by status" [ngModel]="status()" (ngModelChange)="status.set($event); page.set(0)">
          <option value="">All statuses</option>
          @for (s of statusList; track s.key) {
            <option [value]="s.key">{{ s.value.label }}</option>
          }
        </select>
      </header>

      @if (apps.isLoading() && !apps.hasValue()) {
        <div class="card h-40 animate-pulse bg-stone-100/60"></div>
      } @else if (apps.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (apps.hasValue() && apps.value().items.length === 0) {
        <app-empty-state icon="file-text" title="No applications yet" text="Find a job you like and apply in one click.">
          <a routerLink="/jobs" class="btn-dark">Browse jobs</a>
        </app-empty-state>
      } @else if (apps.hasValue()) {
        <ul class="flex flex-col gap-3">
          @for (a of apps.value().items; track a.id) {
            <li class="card flex flex-col gap-4 p-5">
              <div class="flex flex-row items-start gap-4">
                <app-company-logo [name]="a.companyName" [url]="a.companyLogoUrl" class="size-11" [size]="44" />
                <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <a [routerLink]="['/jobs', a.jobId]" class="link w-fit text-base font-semibold">{{ a.jobTitle }}</a>
                  <span class="text-sm text-stone-600">{{ a.companyName }}</span>
                  <span class="text-xs text-stone-500">Applied {{ ago(a.createdAt) }} with {{ a.cvFileName }}</span>
                </div>
                <span class="badge" [class]="statuses[a.status].badge">{{ statuses[a.status].label }}</span>
              </div>
              @if (a.status === 'ASSESSMENT') {
                <a [routerLink]="['/candidate/applications', a.id]" class="alert-info text-sm font-medium">You have a test to take for this job →</a>
              }

              <!-- progress -->
              @if (a.status !== 'REJECTED' && a.status !== 'WITHDRAWN') {
                <ol class="flex flex-row items-center gap-1.5" aria-label="Progress">
                  @for (step of steps; track step; let i = $index) {
                    <li class="flex flex-1 flex-col gap-1">
                      <span class="h-1.5 rounded-full" [class]="i <= stepIndex(a) ? 'bg-brand-600' : 'bg-stone-200'"></span>
                      <span class="hidden text-[11px] sm:block" [class]="i <= stepIndex(a) ? 'text-stone-700' : 'text-stone-400'">{{ statuses[step].label }}</span>
                    </li>
                  }
                </ol>
              }

              <div class="flex flex-row items-center justify-between gap-3 border-t border-stone-100 pt-3 text-xs text-stone-500">
                <span>Last update {{ date(a.updatedAt) }} · <a [routerLink]="['/candidate/applications', a.id]" class="link text-brand-700">Details</a></span>
                @if (withdrawable(a)) {
                  <button type="button" class="font-medium text-red-700 hover:underline" (click)="confirming.set(a)">Withdraw</button>
                }
              </div>
            </li>
          }
        </ul>
        <app-pager [page]="apps.value().page" [totalPages]="apps.value().totalPages" [totalItems]="apps.value().totalItems" (pageChange)="page.set($event)" />
      }
    </div>

    @if (confirming(); as a) {
      <app-modal title="Withdraw this application?" (closed)="confirming.set(null)">
        <p class="text-sm text-stone-600">
          {{ a.companyName }} will no longer see your application to <strong>{{ a.jobTitle }}</strong>. You can't undo this.
        </p>
        <div class="flex flex-row justify-end gap-2">
          <button type="button" class="btn-ghost" (click)="confirming.set(null)">Keep it</button>
          <button type="button" class="btn-danger" [disabled]="busy()" (click)="withdraw(a)">Withdraw</button>
        </div>
      </app-modal>
    }
  `,
})
export class ApplicationsComponent {
  private readonly api = inject(CandidateApi);
  private readonly toasts = inject(ToastService);

  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly statusList = entries(APPLICATION_STATUSES);
  protected readonly steps = STEPS;
  protected readonly ago = timeAgo;
  protected readonly date = formatDate;
  protected readonly withdrawable = (a: Application) => canWithdraw(a.status);

  protected readonly status = signal<ApplicationStatus | ''>('');
  protected readonly page = signal(0);
  protected readonly confirming = signal<Application | null>(null);
  protected readonly busy = signal(false);

  protected readonly apps = rxResource({
    params: () => ({ status: this.status(), page: this.page() }),
    stream: ({ params }) => this.api.applications(params.status, params.page),
  });
  protected readonly error = computed(() => errorMessage(this.apps.error()));

  protected stepIndex(a: Application): number {
    // ASSESSMENT sits between SHORTLISTED and INTERVIEW
    return a.status === 'ASSESSMENT' ? 1 : STEPS.indexOf(a.status);
  }

  protected withdraw(a: Application): void {
    this.busy.set(true);
    this.api.withdraw(a.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.confirming.set(null);
        this.toasts.success('Application withdrawn');
        this.apps.reload();
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(err);
      },
    });
  }
}
