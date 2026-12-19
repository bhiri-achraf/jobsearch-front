import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { HiringApi } from '../../core/api/api.service';
import { AssessmentSummary } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { timeAgo } from '../../shared/format';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /employer/assessments — the company's tests
@Component({
  selector: 'app-assessments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, EmptyStateComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Tests</h1>
          <p class="text-sm text-stone-500">Attach a test to a job, then move applicants to “Assessment” to send it.</p>
        </div>
        <a routerLink="/employer/assessments/new" class="btn-primary w-auto"><app-icon name="plus" class="size-4" /> New test</a>
      </header>

      @if (list.isLoading() && !list.hasValue()) {
        <div class="card h-40 animate-pulse bg-stone-100/60"></div>
      } @else if (list.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if ((list.value() ?? []).length === 0) {
        <app-empty-state icon="layers" title="No test yet" text="Build a short test: choice questions are graded for you." />
      } @else {
        <div class="card overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr><th>Test</th><th>Questions</th><th>Duration</th><th>Pass mark</th><th>Taken</th><th class="sr-only">Actions</th></tr>
            </thead>
            <tbody>
              @for (a of list.value(); track a.id) {
                <tr>
                  <td>
                    <a [routerLink]="['/employer/assessments', a.id]" class="font-medium text-stone-900 hover:underline">{{ a.title }}</a>
                    <div class="text-xs text-stone-500">created {{ ago(a.createdAt) }}</div>
                  </td>
                  <td>{{ a.questionCount }} · {{ a.maxScore }} pts</td>
                  <td>{{ a.durationMinutes }} min</td>
                  <td>{{ a.passPercent }}%</td>
                  <td>
                    @if (a.attemptCount > 0) { <span class="badge badge-brand">{{ a.attemptCount }}</span> } @else { <span class="text-stone-400">–</span> }
                  </td>
                  <td class="text-right whitespace-nowrap">
                    <button type="button" class="btn-ghost" (click)="duplicate(a)">Duplicate</button>
                    <button type="button" class="btn-ghost text-red-700" (click)="archive(a)">Archive</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class AssessmentsComponent {
  private readonly api = inject(HiringApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  protected readonly ago = timeAgo;
  protected readonly list = rxResource({ stream: () => this.api.assessments() });
  protected readonly error = computed(() => errorMessage(this.list.error()));

  protected duplicate(a: AssessmentSummary): void {
    this.api.duplicateAssessment(a.id).subscribe({
      next: (copy) => {
        this.toasts.success('Copy created');
        this.router.navigate(['/employer/assessments', copy.id]);
      },
      error: (err) => this.toasts.error(err),
    });
  }

  protected archive(a: AssessmentSummary): void {
    if (!confirm(`Archive “${a.title}”? Jobs that use it keep it, but you can't pick it any more.`)) return;
    this.api.archiveAssessment(a.id).subscribe({
      next: () => {
        this.toasts.success('Test archived');
        this.list.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }
}
