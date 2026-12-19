import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { HiringApi } from '../../core/api/api.service';
import { APPLICATION_STATUSES, INTERVIEW_MODES, dateTime, entries, scoreColor } from '../../core/api/labels';
import { ApplicationStatus } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent, IconName } from '../../shared/icon/icon.component';
import { timeAgo } from '../../shared/format';

// /employer/dashboard — the recruiter's home: numbers, the pipeline, what needs attention
@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Dashboard</h1>
          <p class="text-sm text-stone-500">Your hiring at a glance.</p>
        </div>
        <a routerLink="/employer/jobs/new" class="btn-primary w-auto"><app-icon name="plus" class="size-4" /> New job</a>
      </header>

      @if (data.isLoading() && !data.hasValue()) {
        <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
          @for (n of [1, 2, 3, 4]; track n) { <div class="card h-24 animate-pulse bg-stone-100/60"></div> }
        </div>
      } @else if (data.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (data.value(); as d) {
        <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
          @for (k of kpis(); track k.label) {
            <div class="card flex flex-col gap-1 p-5">
              <span class="flex flex-row items-center gap-2 text-xs font-medium text-stone-500"><app-icon [name]="k.icon" class="size-4" /> {{ k.label }}</span>
              <span class="text-2xl font-semibold text-stone-900" [class]="k.color ?? ''">{{ k.value }}</span>
              <span class="text-xs text-stone-400">{{ k.hint }}</span>
            </div>
          }
        </div>

        <!-- the pipeline: one bar per status, width = share of all applications -->
        <section class="card flex flex-col gap-4 p-5">
          <h2 class="text-base font-semibold text-stone-900">Pipeline</h2>
          @if (d.totalApplications === 0) {
            <p class="text-sm text-stone-500">No applications yet. Publish a job to start receiving them.</p>
          } @else {
            <div class="flex flex-col gap-2.5">
              @for (s of pipeline(); track s.key) {
                <div class="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3 text-sm">
                  <span class="text-stone-600">{{ s.label }}</span>
                  <div class="h-2.5 overflow-hidden rounded-full bg-stone-100">
                    <div class="h-full rounded-full bg-brand-600" [style.width.%]="s.share"></div>
                  </div>
                  <span class="text-right font-medium text-stone-900 tabular-nums">{{ s.count }}</span>
                </div>
              }
            </div>
          }
        </section>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section class="card flex flex-col gap-3 p-5">
            <h2 class="text-base font-semibold text-stone-900">Latest applications</h2>
            <ul class="flex flex-col divide-y divide-stone-100">
              @for (a of d.recentApplications; track a.id) {
                <li>
                  <a [routerLink]="['/employer/applications', a.id]" class="flex flex-row items-center gap-3 py-2.5 hover:bg-stone-50">
                    <span class="flex min-w-0 flex-1 flex-col">
                      <span class="truncate text-sm font-medium text-stone-900">{{ a.candidateName }}</span>
                      <span class="truncate text-xs text-stone-500">{{ a.jobTitle }} · {{ ago(a.createdAt) }}</span>
                    </span>
                    @if (a.aiScore !== null) { <span class="text-xs font-medium" [class]="color(a.aiScore)">{{ a.aiScore }}%</span> }
                    <span class="badge" [class]="statuses[a.status].badge">{{ statuses[a.status].label }}</span>
                  </a>
                </li>
              } @empty {
                <li class="py-4 text-sm text-stone-500">Nothing yet.</li>
              }
            </ul>
          </section>

          <section class="card flex flex-col gap-3 p-5">
            <div class="flex flex-row items-center justify-between">
              <h2 class="text-base font-semibold text-stone-900">Upcoming interviews</h2>
              <a routerLink="/employer/interviews" class="link text-sm text-brand-700">All</a>
            </div>
            <ul class="flex flex-col divide-y divide-stone-100">
              @for (i of d.upcomingInterviews; track i.id) {
                <li>
                  <a [routerLink]="['/employer/applications', i.applicationId]" class="flex flex-row items-center gap-3 py-2.5 hover:bg-stone-50">
                    <app-icon name="video" class="size-4 text-brand-700" />
                    <span class="flex min-w-0 flex-1 flex-col">
                      <span class="truncate text-sm font-medium text-stone-900">{{ i.candidateName }}</span>
                      <span class="truncate text-xs text-stone-500">{{ i.jobTitle }} · {{ modes[i.mode] }}</span>
                    </span>
                    <span class="text-xs text-stone-600">{{ when(i.scheduledAt) }}</span>
                  </a>
                </li>
              } @empty {
                <li class="py-4 text-sm text-stone-500">No interview planned.</li>
              }
            </ul>
          </section>
        </div>

        <section class="card flex flex-col gap-3 p-5">
          <h2 class="text-base font-semibold text-stone-900">Jobs by applications</h2>
          <ul class="flex flex-col divide-y divide-stone-100">
            @for (j of d.topJobs; track j.jobId) {
              <li>
                <a [routerLink]="['/employer/jobs', j.jobId, 'applicants']" class="flex flex-row items-center justify-between gap-3 py-2.5 text-sm hover:bg-stone-50">
                  <span class="font-medium text-stone-900">{{ j.title }}</span>
                  <span class="text-stone-600">{{ j.applications }} applicant{{ j.applications === 1 ? '' : 's' }}</span>
                </a>
              </li>
            } @empty {
              <li class="py-4 text-sm text-stone-500">No published job yet.</li>
            }
          </ul>
        </section>
      }
    </div>
  `,
})
export class DashboardComponent {
  private readonly api = inject(HiringApi);

  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly modes = INTERVIEW_MODES;
  protected readonly when = dateTime;
  protected readonly ago = timeAgo;
  protected readonly color = scoreColor;

  protected readonly data = rxResource({ stream: () => this.api.dashboard() });
  protected readonly error = computed(() => errorMessage(this.data.error()));

  protected readonly kpis = computed(() => {
    const d = this.data.value();
    if (!d) return [];
    const items: { label: string; value: string | number; hint: string; icon: IconName; color?: string }[] = [
      { label: 'Open jobs', value: d.jobsByStatus.PUBLISHED ?? 0, hint: `${d.jobsByStatus.DRAFT ?? 0} draft`, icon: 'briefcase' },
      { label: 'Applications', value: d.totalApplications, hint: `${d.applicationsThisWeek} this week`, icon: 'file-text' },
      {
        label: 'Average AI match',
        value: d.averageAiScore === null ? '–' : `${d.averageAiScore}%`,
        hint: 'scored CVs only',
        icon: 'sparkles',
        color: scoreColor(d.averageAiScore),
      },
      { label: 'Interviews', value: d.interviewsNext7Days, hint: `next 7 days · ${d.testsToGrade} test${d.testsToGrade === 1 ? '' : 's'} to grade`, icon: 'video' },
    ];
    return items;
  });

  protected readonly pipeline = computed(() => {
    const d = this.data.value();
    if (!d) return [];
    const max = Math.max(1, ...Object.values(d.applicationsByStatus).map((n) => n ?? 0));
    return entries(APPLICATION_STATUSES).map((s) => {
      const count = d.applicationsByStatus[s.key as ApplicationStatus] ?? 0;
      return { key: s.key, label: s.value.label, count, share: (count / max) * 100 };
    });
  });
}
