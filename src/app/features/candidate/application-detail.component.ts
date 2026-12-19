import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { CandidateApi } from '../../core/api/api.service';
import { APPLICATION_STATUSES, ATTEMPT_STATUSES, INTERVIEW_MODES, INTERVIEW_STATUSES, PROVIDERS, dateTime } from '../../core/api/labels';
import { errorMessage } from '../../core/auth/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { CompanyLogoComponent } from '../../shared/ui/company-logo.component';
import { TimelineComponent } from '../../shared/ui/timeline.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /candidate/applications/:id — where my application stands: timeline, the test, the interviews
@Component({
  selector: 'app-application-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, CompanyLogoComponent, TimelineComponent],
  template: `
    <a routerLink="/candidate/applications" class="mb-6 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
      <app-icon name="chevron-left" class="size-4" /> Applications
    </a>

    @if (detail.isLoading() && !detail.hasValue()) {
      <div class="card h-64 animate-pulse bg-stone-100/60"></div>
    } @else if (detail.error()) {
      <p class="alert-error" role="alert">{{ error() }}</p>
    } @else if (detail.value(); as d) {
      <div class="flex flex-col gap-6">
        <header class="card flex flex-row flex-wrap items-center gap-4 p-5">
          <app-company-logo [name]="d.application.companyName" [url]="d.application.companyLogoUrl" class="size-14" />
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <a [routerLink]="['/jobs', d.application.jobId]" class="text-xl font-semibold text-stone-900 hover:underline">{{ d.application.jobTitle }}</a>
            <a [routerLink]="['/companies', d.application.companySlug]" class="text-sm text-stone-600 hover:underline">{{ d.application.companyName }}</a>
          </div>
          <span class="badge" [class]="statuses[d.application.status].badge">{{ statuses[d.application.status].label }}</span>
        </header>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem]">
          <div class="flex flex-col gap-6">
            <!-- the test -->
            @if (d.assessment; as t) {
              <section class="card flex flex-col gap-4 p-5">
                <h2 class="flex flex-row items-center gap-2 text-base font-semibold text-stone-900">
                  <app-icon name="layers" class="size-5 text-brand-700" /> {{ t.title }}
                </h2>
                <p class="text-sm text-stone-600">{{ t.questionCount }} questions · {{ t.durationMinutes }} minutes</p>
                @switch (t.status) {
                  @case (null) {
                    @if (d.application.status === 'ASSESSMENT') {
                      <p class="alert-info">The timer starts when you click Start and keeps running if you leave the page. Your answers are saved one by one.</p>
                      <button type="button" class="btn-primary w-auto self-start" [disabled]="starting()" (click)="start(d.application.id)">
                        <app-icon name="clock" class="size-4" /> Start the test
                      </button>
                    } @else {
                      <p class="text-sm text-stone-500">The recruiter will send you this test if your application moves forward.</p>
                    }
                  }
                  @case ('IN_PROGRESS') {
                    <a [routerLink]="['/candidate/attempts', t.attemptId]" class="btn-primary w-auto self-start">Continue the test</a>
                  }
                  @default {
                    <div class="flex flex-row flex-wrap items-center gap-3">
                      <span class="badge" [class]="attemptStatuses[t.status!].badge">{{ attemptStatuses[t.status!].label }}</span>
                      @if (t.status === 'GRADED') {
                        <span class="text-sm text-stone-700">Score <strong>{{ t.totalScore }} / {{ t.maxScore }}</strong></span>
                        <span class="badge" [class]="t.passed ? 'badge-green' : 'badge-red'">{{ t.passed ? 'Passed' : 'Not passed' }}</span>
                      }
                    </div>
                  }
                }
              </section>
            }

            <!-- interviews -->
            <section class="card flex flex-col gap-4 p-5">
              <h2 class="flex flex-row items-center gap-2 text-base font-semibold text-stone-900">
                <app-icon name="video" class="size-5 text-brand-700" /> Interviews
              </h2>
              @for (i of d.interviews; track i.id) {
                <div class="flex flex-col gap-2 rounded-lg border border-stone-200 p-4" [class.opacity-60]="i.status !== 'SCHEDULED'">
                  <div class="flex flex-row flex-wrap items-center justify-between gap-2">
                    <span class="font-medium text-stone-900">{{ when(i.scheduledAt) }} · {{ i.durationMinutes }} min</span>
                    <span class="badge" [class]="interviewStatuses[i.status].badge">{{ interviewStatuses[i.status].label }}</span>
                  </div>
                  <span class="text-sm text-stone-600">
                    {{ modes[i.mode] }}@if (i.provider) { · {{ providers[i.provider] }} }@if (i.location) { · {{ i.location }} }
                  </span>
                  @if (i.meetingUrl && i.status === 'SCHEDULED') {
                    <a [href]="i.meetingUrl" target="_blank" rel="noopener" class="link text-sm text-brand-700">Join the meeting</a>
                  }
                </div>
              } @empty {
                <p class="text-sm text-stone-500">No interview scheduled.</p>
              }
            </section>

            @if (d.application.coverLetter) {
              <section class="card flex flex-col gap-2 p-5">
                <h2 class="text-base font-semibold text-stone-900">Your cover letter</h2>
                <p class="text-sm leading-relaxed whitespace-pre-line text-stone-700">{{ d.application.coverLetter }}</p>
              </section>
            }
          </div>

          <aside class="card flex flex-col gap-4 self-start p-5">
            <h2 class="text-base font-semibold text-stone-900">History</h2>
            <app-timeline [items]="d.timeline" />
          </aside>
        </div>
      </div>
    }
  `,
})
export class ApplicationDetailComponent {
  private readonly api = inject(CandidateApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  protected readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly attemptStatuses = ATTEMPT_STATUSES;
  protected readonly interviewStatuses = INTERVIEW_STATUSES;
  protected readonly modes = INTERVIEW_MODES;
  protected readonly providers = PROVIDERS;
  protected readonly when = dateTime;

  protected readonly detail = rxResource({
    params: () => Number(this.id()),
    stream: ({ params }) => this.api.application(params),
  });
  protected readonly error = computed(() => errorMessage(this.detail.error()));
  protected readonly starting = signal(false);

  protected start(applicationId: number): void {
    if (!confirm('Start the test now? The timer cannot be paused.')) return;
    this.starting.set(true);
    this.api.startAttempt(applicationId).subscribe({
      next: (a) => this.router.navigate(['/candidate/attempts', a.id]),
      error: (err) => {
        this.starting.set(false);
        this.toasts.error(err);
      },
    });
  }
}
