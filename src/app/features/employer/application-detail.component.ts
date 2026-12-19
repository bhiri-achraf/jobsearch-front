import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { EmployerApi, HiringApi, PublicApi } from '../../core/api/api.service';
import {
  APPLICATION_STATUSES,
  ATTEMPT_STATUSES,
  INTERVIEW_MODES,
  INTERVIEW_STATUSES,
  PROVIDERS,
  dateTime,
  entries,
  scoreColor,
} from '../../core/api/labels';
import { ApplicationStatus, EmployerApplicationDetail, InterviewMode, MeetingProvider } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { formatDate, initials, saveBlob, timeAgo } from '../../shared/format';
import { ModalComponent } from '../../shared/ui/modal.component';
import { TimelineComponent } from '../../shared/ui/timeline.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /employer/applications/:id — one application, everything the recruiter needs on one page
@Component({
  selector: 'app-employer-application',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent, ModalComponent, TimelineComponent],
  template: `
    @if (detail.isLoading() && !detail.hasValue()) {
      <div class="card h-64 animate-pulse bg-stone-100/60"></div>
    } @else if (detail.error()) {
      <p class="alert-error" role="alert">{{ error() }}</p>
    } @else if (detail.value(); as d) {
      <a [routerLink]="['/employer/jobs', d.jobId, 'applicants']" class="mb-6 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
        <app-icon name="chevron-left" class="size-4" /> {{ d.jobTitle }}
      </a>

      <div class="flex flex-col gap-6">
        <!-- who -->
        <header class="card flex flex-row flex-wrap items-start gap-4 p-5">
          <span class="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-100 text-base font-semibold text-brand-800">{{ initials(d.candidate.fullName) }}</span>
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <h1 class="text-xl font-semibold text-stone-900">{{ d.candidate.fullName }}</h1>
            @if (d.candidate.headline) { <p class="text-sm text-stone-600">{{ d.candidate.headline }}</p> }
            <div class="mt-1 flex flex-row flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">
              <a [href]="'mailto:' + d.candidate.email" class="flex items-center gap-1 hover:text-stone-900"><app-icon name="mail" class="size-3.5" /> {{ d.candidate.email }}</a>
              @if (d.candidate.phone) { <span>{{ d.candidate.phone }}</span> }
              @if (d.candidate.location) { <span class="flex items-center gap-1"><app-icon name="map-pin" class="size-3.5" /> {{ d.candidate.location }}</span> }
              <span class="flex items-center gap-1"><app-icon name="clock" class="size-3.5" /> Applied {{ ago(d.application.appliedAt) }}</span>
            </div>
          </div>
          <div class="flex flex-col items-end gap-2">
            <span class="badge" [class]="statuses[d.application.status].badge">{{ statuses[d.application.status].label }}</span>
            <button type="button" class="btn-secondary" [disabled]="downloading()" (click)="downloadCv(d)">
              <app-icon name="download" class="size-4" /> CV
            </button>
          </div>
        </header>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem]">
          <div class="flex flex-col gap-6">
            <!-- AI -->
            <section class="card flex flex-col gap-4 p-5">
              <h2 class="flex flex-row items-center gap-2 text-base font-semibold text-stone-900">
                <app-icon name="sparkles" class="size-5 text-amber-500" /> AI match
              </h2>
              @if (d.aiBreakdown; as ai) {
                <div class="flex flex-row flex-wrap items-center gap-6">
                  <span class="text-4xl font-semibold" [class]="color(ai.score)">{{ ai.score }}%</span>
                  <div class="grid flex-1 grid-cols-3 gap-3">
                    @for (p of [['Skills', ai.skills], ['Experience', ai.experience], ['Education', ai.education]]; track p[0]) {
                      <div class="flex flex-col gap-1">
                        <span class="text-xs text-stone-500">{{ p[0] }}</span>
                        <div class="h-2 overflow-hidden rounded-full bg-stone-100"><div class="h-full rounded-full bg-brand-600" [style.width.%]="p[1]"></div></div>
                        <span class="text-xs font-medium text-stone-700">{{ p[1] }}%</span>
                      </div>
                    }
                  </div>
                </div>
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <ul class="flex flex-col gap-1 text-sm">
                    @for (s of ai.strengths; track s) { <li class="flex gap-2 text-stone-700"><app-icon name="check" class="mt-0.5 size-4 shrink-0 text-emerald-600" /> {{ s }}</li> }
                  </ul>
                  <ul class="flex flex-col gap-1 text-sm">
                    @for (g of ai.gaps; track g) { <li class="flex gap-2 text-stone-700"><app-icon name="alert" class="mt-0.5 size-4 shrink-0 text-amber-600" /> {{ g }}</li> }
                  </ul>
                </div>
                <p class="text-[11px] text-stone-400">Scored by {{ ai.scorer === 'keyword' ? 'the keyword matcher' : ai.scorer }}. A hint to sort applicants, not a decision.</p>
              } @else {
                <p class="text-sm text-stone-500">
                  @switch (d.application.aiStatus) {
                    @case ('PENDING') { Scoring… refresh in a few seconds. }
                    @case ('SKIPPED') { No readable text in the CV (a scanned PDF?): read it yourself. }
                    @default { The score could not be computed. }
                  }
                </p>
              }
            </section>

            <!-- status -->
            <section class="card flex flex-col gap-3 p-5">
              <h2 class="text-base font-semibold text-stone-900">Next step</h2>
              @if (d.nextStatuses.length) {
                <textarea rows="2" class="field-input" maxlength="1000" placeholder="Note for the candidate's history (optional, they see it)" [(ngModel)]="statusNote"></textarea>
                <div class="flex flex-row flex-wrap gap-2">
                  @for (s of d.nextStatuses; track s) {
                    <button type="button" [class]="s === 'REJECTED' ? 'btn-danger' : 'btn-dark'"
                      [disabled]="moving() || (s === 'ASSESSMENT' && !d.jobHasAssessment)"
                      [title]="s === 'ASSESSMENT' && !d.jobHasAssessment ? 'Attach a test to the job first' : ''" (click)="move(d, s)">
                      {{ s === 'REJECTED' ? 'Reject' : s === 'ASSESSMENT' ? 'Send the test' : 'Move to ' + statuses[s].label.toLowerCase() }}
                    </button>
                  }
                  @if (canSchedule(d)) {
                    <button type="button" class="btn-secondary" (click)="openSchedule()"><app-icon name="video" class="size-4" /> Schedule interview</button>
                  }
                </div>
              } @else {
                <p class="text-sm text-stone-500">This application is {{ statuses[d.application.status].label.toLowerCase() }}.</p>
              }
            </section>

            <!-- the test -->
            @if (d.assessment; as t) {
              <section class="card flex flex-col gap-4 p-5">
                <div class="flex flex-row flex-wrap items-center justify-between gap-2">
                  <h2 class="flex flex-row items-center gap-2 text-base font-semibold text-stone-900"><app-icon name="layers" class="size-5 text-brand-700" /> {{ t.title }}</h2>
                  @if (t.status) { <span class="badge" [class]="attemptStatuses[t.status].badge">{{ attemptStatuses[t.status].label }}</span> }
                </div>
                @if (!t.attemptId) {
                  <p class="text-sm text-stone-500">{{ d.application.status === 'ASSESSMENT' ? 'Sent: the candidate has not started yet.' : 'Not sent yet.' }}</p>
                } @else if (review.hasValue() && review.value(); as r) {
                  <p class="text-sm text-stone-700">
                    @if (r.totalScore !== null) { Score <strong>{{ r.totalScore }} / {{ r.maxScore }}</strong> · pass mark {{ r.passPercent }}% ·
                      <span [class]="r.passed ? 'text-emerald-700' : 'text-red-700'">{{ r.passed ? 'passed' : 'not passed' }}</span>
                    } @else if (r.status === 'IN_PROGRESS') { In progress, deadline {{ when(r.deadlineAt) }}
                    } @else { Choice questions: {{ r.autoScore }} pts. Grade the written answers below. }
                  </p>
                  @for (ans of r.answers; track ans.questionId) {
                    <div class="flex flex-col gap-2 rounded-lg border border-stone-200 p-4">
                      <div class="flex flex-row items-start justify-between gap-3">
                        <span class="text-sm font-medium whitespace-pre-line text-stone-900">{{ ans.position }}. {{ ans.prompt }}</span>
                        <span class="shrink-0 text-xs" [class]="ans.pointsAwarded === null ? 'text-amber-700' : 'text-stone-500'">
                          {{ ans.pointsAwarded === null ? '?' : ans.pointsAwarded }} / {{ ans.points }}
                        </span>
                      </div>
                      @if (ans.options.length) {
                        <ul class="flex flex-col gap-1 text-sm">
                          @for (o of ans.options; track o.id) {
                            <li class="flex flex-row items-center gap-2" [class]="o.correct ? 'text-emerald-800' : o.selected ? 'text-red-700' : 'text-stone-500'">
                              <app-icon [name]="o.selected ? 'check' : 'x'" class="size-3.5" [class.invisible]="!o.selected" />
                              {{ o.label }} @if (o.correct) { <span class="text-[11px]">(correct)</span> }
                            </li>
                          }
                        </ul>
                      } @else {
                        <p class="rounded bg-stone-50 p-3 text-sm whitespace-pre-wrap text-stone-800" [class.font-mono]="ans.type === 'CODING'">{{ ans.textAnswer || '(no answer)' }}</p>
                        @if (r.status === 'SUBMITTED' || r.status === 'GRADED') {
                          @if (ans.textAnswer) {
                            <div class="flex flex-row items-center gap-2">
                              <input type="number" min="0" [max]="ans.points" step="0.5" class="field-input w-24" [attr.aria-label]="'Points for question ' + ans.position"
                                [value]="ans.pointsAwarded ?? ''" #pts />
                              <button type="button" class="btn-secondary" [disabled]="grading()" (click)="grade(r.id, ans.questionId, pts.value)">
                                {{ ans.needsGrading ? 'Grade' : 'Change' }}
                              </button>
                            </div>
                          }
                        }
                      }
                    </div>
                  }
                }
              </section>
            }

            <!-- interviews -->
            <section class="card flex flex-col gap-3 p-5">
              <div class="flex flex-row items-center justify-between">
                <h2 class="flex flex-row items-center gap-2 text-base font-semibold text-stone-900"><app-icon name="video" class="size-5 text-brand-700" /> Interviews</h2>
                @if (canSchedule(d)) { <button type="button" class="btn-ghost" (click)="openSchedule()"><app-icon name="plus" class="size-4" /> Schedule</button> }
              </div>
              @for (i of d.interviews; track i.id) {
                <div class="flex flex-row flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 p-3 text-sm">
                  <span>
                    <strong class="font-medium text-stone-900">{{ when(i.scheduledAt) }}</strong> · {{ i.durationMinutes }} min · {{ modes[i.mode] }}
                    @if (i.interviewerEmail) { · {{ i.interviewerEmail }} }
                    @if (i.feedback) { <span class="block text-stone-600 italic">“{{ i.feedback }}” @if (i.rating) { ({{ i.rating }}/5) }</span> }
                  </span>
                  <span class="flex flex-row items-center gap-2">
                    <span class="badge" [class]="interviewStatuses[i.status].badge">{{ interviewStatuses[i.status].label }}</span>
                    @if (i.status === 'SCHEDULED') { <button type="button" class="btn-ghost text-red-700" (click)="cancelInterview(i.id)">Cancel</button> }
                  </span>
                </div>
              } @empty {
                <p class="text-sm text-stone-500">None yet.</p>
              }
            </section>

            <!-- profile -->
            <section class="card flex flex-col gap-5 p-5">
              <h2 class="text-base font-semibold text-stone-900">Profile</h2>
              @if (d.candidate.bio) { <p class="text-sm whitespace-pre-line text-stone-700">{{ d.candidate.bio }}</p> }
              @if (d.candidate.skills.length) {
                <div class="flex flex-row flex-wrap gap-2">
                  @for (s of d.candidate.skills; track s.skillId) { <span class="chip">{{ s.name }} · {{ s.level }}/5</span> }
                </div>
              }
              @if (d.candidate.experiences.length) {
                <div class="flex flex-col gap-3">
                  <h3 class="text-sm font-semibold text-stone-900">Experience</h3>
                  @for (e of d.candidate.experiences; track e.id) {
                    <div class="flex flex-col">
                      <span class="text-sm font-medium text-stone-900">{{ e.jobTitle }} · {{ e.companyName }}</span>
                      <span class="text-xs text-stone-500">{{ month(e.startDate) }} – {{ e.endDate ? month(e.endDate) : 'now' }}</span>
                      @if (e.description) { <p class="mt-1 text-sm text-stone-600">{{ e.description }}</p> }
                    </div>
                  }
                </div>
              }
              @if (d.candidate.educations.length) {
                <div class="flex flex-col gap-2">
                  <h3 class="text-sm font-semibold text-stone-900">Education</h3>
                  @for (e of d.candidate.educations; track e.id) {
                    <span class="text-sm text-stone-700">{{ e.degree }}@if (e.fieldOfStudy) { , {{ e.fieldOfStudy }} } · {{ e.institution }}</span>
                  }
                </div>
              }
              @if (d.application.coverLetter) {
                <div class="flex flex-col gap-2">
                  <h3 class="text-sm font-semibold text-stone-900">Cover letter</h3>
                  <p class="rounded-lg bg-stone-50 p-4 text-sm leading-relaxed whitespace-pre-line text-stone-700">{{ d.application.coverLetter }}</p>
                </div>
              }
            </section>
          </div>

          <aside class="flex flex-col gap-6 self-start">
            <section class="card flex flex-col gap-3 p-5">
              <h2 class="flex flex-row items-center gap-2 text-base font-semibold text-stone-900"><app-icon name="message-square" class="size-4" /> Team notes</h2>
              @for (n of d.notes; track n.id) {
                <div class="flex flex-col gap-1 rounded-lg bg-amber-50/60 p-3">
                  <p class="text-sm whitespace-pre-line text-stone-800">{{ n.body }}</p>
                  <span class="text-[11px] text-stone-500">{{ n.authorEmail ?? 'Deleted user' }} · {{ ago(n.createdAt) }}</span>
                </div>
              } @empty {
                <p class="text-sm text-stone-500">No notes yet. The candidate never sees them.</p>
              }
              <textarea rows="2" class="field-input" maxlength="5000" placeholder="Write a note…" aria-label="New note" [(ngModel)]="noteText"></textarea>
              <button type="button" class="btn-secondary self-end" [disabled]="!noteText().trim() || busy()" (click)="addNote(d)">Add note</button>
            </section>
            <section class="card flex flex-col gap-4 p-5">
              <h2 class="text-base font-semibold text-stone-900">History</h2>
              <app-timeline [items]="d.timeline" />
            </section>
          </aside>
        </div>
      </div>

      @if (scheduling()) {
        <app-modal title="Schedule an interview" (closed)="scheduling.set(false)">
          <form class="flex flex-col gap-4" (ngSubmit)="schedule(d)">
            <div class="grid grid-cols-2 gap-4">
              <div class="flex flex-col gap-1.5">
                <label for="when" class="field-label">Date and time</label>
                <input id="when" name="when" type="datetime-local" class="field-input" required [(ngModel)]="form.when" />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="dur" class="field-label">Duration</label>
                <select id="dur" name="dur" class="field-input" [(ngModel)]="form.duration">
                  @for (m of [30, 45, 60, 90]; track m) { <option [ngValue]="m">{{ m }} min</option> }
                </select>
              </div>
            </div>
            <div class="flex flex-col gap-1.5">
              <span class="field-label">How</span>
              <div class="flex flex-row gap-2">
                @for (m of modeList; track m.key) {
                  <label class="chip cursor-pointer" [class.bg-brand-100]="form.mode === m.key">
                    <input type="radio" name="mode" class="sr-only" [value]="m.key" [(ngModel)]="form.mode" /> {{ m.value }}
                  </label>
                }
              </div>
            </div>
            @if (form.mode === 'VIDEO') {
              <div class="grid grid-cols-[10rem_1fr] gap-4">
                <select name="prov" class="field-input" aria-label="Provider" [(ngModel)]="form.provider">
                  @for (p of providerList; track p.key) { <option [value]="p.key">{{ p.value }}</option> }
                </select>
                <input name="url" type="url" class="field-input" placeholder="https://meet.google.com/…" aria-label="Meeting link" [(ngModel)]="form.meetingUrl" />
              </div>
            }
            @if (form.mode === 'ONSITE') {
              <input name="loc" class="field-input" placeholder="Address" aria-label="Address" maxlength="255" [(ngModel)]="form.location" />
            }
            <div class="flex flex-col gap-1.5">
              <label for="who" class="field-label">Interviewer</label>
              <select id="who" name="who" class="field-input" [(ngModel)]="form.interviewerId">
                <option [ngValue]="null">Me</option>
                @for (m of (members.hasValue() ? members.value() : []); track m.userId) { <option [ngValue]="m.userId">{{ m.email }}</option> }
              </select>
            </div>
            @if (scheduleError()) { <p class="alert-error" role="alert">{{ scheduleError() }}</p> }
            <div class="flex flex-row justify-end gap-2">
              <button type="button" class="btn-secondary" (click)="scheduling.set(false)">Cancel</button>
              <button type="submit" class="btn-primary w-auto" [disabled]="busy()">Schedule and notify</button>
            </div>
          </form>
        </app-modal>
      }
    }
  `,
})
export class EmployerApplicationComponent {
  private readonly hiring = inject(HiringApi);
  private readonly employer = inject(EmployerApi);
  private readonly files = inject(PublicApi);
  private readonly toasts = inject(ToastService);

  readonly id = input.required<string>();

  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly attemptStatuses = ATTEMPT_STATUSES;
  protected readonly interviewStatuses = INTERVIEW_STATUSES;
  protected readonly modes = INTERVIEW_MODES;
  protected readonly modeList = entries(INTERVIEW_MODES);
  protected readonly providerList = entries(PROVIDERS);
  protected readonly when = dateTime;
  protected readonly ago = timeAgo;
  protected readonly initials = initials;
  protected readonly color = scoreColor;
  protected month = (d: string) => formatDate(d).slice(0, 7);

  protected readonly detail = rxResource({
    params: () => Number(this.id()),
    stream: ({ params }) => this.hiring.application(params),
  });
  protected readonly error = computed(() => errorMessage(this.detail.error()));

  protected readonly review = rxResource({
    params: () => this.detail.value()?.assessment?.attemptId ?? undefined,
    stream: ({ params }) => (params === undefined ? of(null) : this.hiring.review(params)),
  });

  protected readonly members = rxResource({
    params: () => this.scheduling() || undefined,
    stream: ({ params }) => (params ? this.hiring.members() : of([])),
  });

  protected readonly statusNote = linkedSignal({ source: () => this.detail.value()?.application.status, computation: () => '' });
  protected readonly noteText = signal('');
  protected readonly moving = signal(false);
  protected readonly busy = signal(false);
  protected readonly grading = signal(false);
  protected readonly downloading = signal(false);
  protected readonly scheduling = signal(false);
  protected readonly scheduleError = signal<string | null>(null);
  protected form = this.blankForm();

  private blankForm() {
    const tomorrow = new Date(Date.now() + 86400_000);
    tomorrow.setHours(10, 0, 0, 0);
    const local = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    return {
      when: local,
      duration: 45,
      mode: 'VIDEO' as InterviewMode,
      provider: 'GOOGLE_MEET' as MeetingProvider,
      meetingUrl: '',
      location: '',
      interviewerId: null as number | null,
    };
  }

  protected canSchedule(d: EmployerApplicationDetail): boolean {
    return ['SHORTLISTED', 'ASSESSMENT', 'INTERVIEW'].includes(d.application.status);
  }

  protected openSchedule(): void {
    this.form = this.blankForm();
    this.scheduleError.set(null);
    this.scheduling.set(true);
  }

  protected move(d: EmployerApplicationDetail, to: ApplicationStatus): void {
    if (to === 'REJECTED' && !confirm(`Reject ${d.candidate.fullName}? This is final.`)) return;
    this.moving.set(true);
    this.employer.changeStatus(d.application.id, to, this.statusNote().trim() || null).subscribe({
      next: () => {
        this.moving.set(false);
        this.toasts.success(to === 'ASSESSMENT' ? 'Test sent to the candidate' : `Moved to ${this.statuses[to].label.toLowerCase()}`);
        this.detail.reload();
      },
      error: (err) => {
        this.moving.set(false);
        this.toasts.error(err);
      },
    });
  }

  protected grade(attemptId: number, questionId: number, value: string): void {
    if (value === '') return;
    this.grading.set(true);
    this.hiring.grade(attemptId, questionId, Number(value)).subscribe({
      next: (r) => {
        this.grading.set(false);
        this.toasts.success(r.status === 'GRADED' ? `Graded: ${r.totalScore} / ${r.maxScore}` : 'Points saved');
        this.review.reload();
        if (r.status === 'GRADED') this.detail.reload();
      },
      error: (err) => {
        this.grading.set(false);
        this.toasts.error(err);
      },
    });
  }

  protected schedule(d: EmployerApplicationDetail): void {
    const f = this.form;
    this.busy.set(true);
    this.scheduleError.set(null);
    this.hiring
      .schedule(d.application.id, {
        scheduledAt: new Date(f.when).toISOString(),
        durationMinutes: f.duration,
        mode: f.mode,
        provider: f.mode === 'VIDEO' ? f.provider : null,
        meetingUrl: f.mode === 'VIDEO' ? f.meetingUrl.trim() || null : null,
        location: f.mode === 'ONSITE' ? f.location.trim() || null : null,
        interviewerId: f.interviewerId,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.scheduling.set(false);
          this.toasts.success('Interview scheduled: the candidate is notified');
          this.detail.reload();
        },
        error: (err) => {
          this.busy.set(false);
          this.scheduleError.set(errorMessage(err));
        },
      });
  }

  protected cancelInterview(id: number): void {
    if (!confirm('Cancel this interview? The candidate gets a notification.')) return;
    this.hiring.cancelInterview(id).subscribe({
      next: () => {
        this.toasts.success('Interview cancelled');
        this.detail.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }

  protected addNote(d: EmployerApplicationDetail): void {
    const body = this.noteText().trim();
    if (!body) return;
    this.busy.set(true);
    this.employer.addNote(d.application.id, body).subscribe({
      next: () => {
        this.busy.set(false);
        this.noteText.set('');
        this.detail.reload();
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(err);
      },
    });
  }

  protected downloadCv(d: EmployerApplicationDetail): void {
    this.downloading.set(true);
    this.files.download(d.application.cvUrl).subscribe({
      next: (blob) => {
        this.downloading.set(false);
        saveBlob(blob, d.application.cvFileName);
      },
      error: (err) => {
        this.downloading.set(false);
        this.toasts.error(err);
      },
    });
  }
}
