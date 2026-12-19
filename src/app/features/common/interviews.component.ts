import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HiringApi, MeApi } from '../../core/api/api.service';
import { INTERVIEW_MODES, INTERVIEW_STATUSES, PROVIDERS, dateTime } from '../../core/api/labels';
import { Interview } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { ModalComponent } from '../../shared/ui/modal.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /candidate/interviews and /employer/interviews — one page, GET /api/me/interviews answers for the role.
// Recruiters also close interviews here: completed (with feedback), no-show, cancelled.
@Component({
  selector: 'app-interviews',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent, EmptyStateComponent, ModalComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Interviews</h1>
          <p class="text-sm text-stone-500">Times are shown in your time zone.</p>
        </div>
        <div class="flex flex-row gap-1 rounded-lg bg-stone-100 p-1 text-sm">
          <button type="button" class="rounded-md px-3 py-1.5" [class]="tab() === 'upcoming' ? 'bg-white shadow-sm' : 'text-stone-600'" (click)="tab.set('upcoming')">Upcoming</button>
          <button type="button" class="rounded-md px-3 py-1.5" [class]="tab() === 'past' ? 'bg-white shadow-sm' : 'text-stone-600'" (click)="tab.set('past')">Past & cancelled</button>
        </div>
      </header>

      @if (list.isLoading() && !list.hasValue()) {
        <div class="card h-40 animate-pulse bg-stone-100/60"></div>
      } @else if (list.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (shown().length === 0) {
        <app-empty-state icon="video" [title]="tab() === 'upcoming' ? 'No upcoming interview' : 'Nothing here yet'"
          [text]="employer() ? 'Schedule one from an application page.' : 'When a recruiter invites you, it shows up here.'" />
      } @else {
        <ul class="flex flex-col gap-3">
          @for (i of shown(); track i.id) {
            <li class="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
              <div class="flex w-28 shrink-0 flex-col">
                <span class="text-xs font-medium tracking-wide text-brand-700 uppercase">{{ day(i.scheduledAt) }}</span>
                <span class="text-lg font-semibold text-stone-900">{{ hour(i.scheduledAt) }}</span>
                <span class="text-xs text-stone-500">{{ i.durationMinutes }} min</span>
              </div>
              <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <a [routerLink]="employer() ? ['/employer/applications', i.applicationId] : ['/candidate/applications', i.applicationId]"
                  class="font-medium text-stone-900 hover:underline">
                  {{ employer() ? i.candidateName : i.companyName }} · {{ i.jobTitle }}
                </a>
                <span class="text-sm text-stone-600">
                  {{ modes[i.mode] }}@if (i.provider) { · {{ providers[i.provider] }} }@if (i.location) { · {{ i.location }} }
                  @if (employer() && i.interviewerEmail) { · with {{ i.interviewerEmail }} }
                </span>
                @if (i.feedback) { <p class="mt-1 text-sm text-stone-600 italic">“{{ i.feedback }}” @if (i.rating) { · {{ i.rating }}/5 }</p> }
              </div>
              <div class="flex flex-row flex-wrap items-center gap-2">
                <span class="badge" [class]="statuses[i.status].badge">{{ statuses[i.status].label }}</span>
                @if (i.status === 'SCHEDULED') {
                  @if (i.meetingUrl) { <a [href]="i.meetingUrl" target="_blank" rel="noopener" class="btn-secondary">Join</a> }
                  @if (employer()) {
                    <button type="button" class="btn-dark" (click)="closing.set(i)">Done</button>
                    <button type="button" class="btn-ghost" (click)="noShow(i)">No-show</button>
                    <button type="button" class="btn-ghost text-red-700" (click)="cancel(i)">Cancel</button>
                  }
                }
              </div>
            </li>
          }
        </ul>
      }
    </div>

    @if (closing(); as i) {
      <app-modal title="How did it go?" (closed)="closing.set(null)">
        <form class="flex flex-col gap-4" (ngSubmit)="complete(i)">
          <div class="flex flex-col gap-1.5">
            <span class="field-label">Rating</span>
            <div class="flex flex-row gap-1">
              @for (n of [1, 2, 3, 4, 5]; track n) {
                <button type="button" class="icon-btn" [attr.aria-label]="n + ' out of 5'" (click)="rating.set(n)">
                  <app-icon name="star" [filled]="n <= rating()" class="size-6 text-amber-400" />
                </button>
              }
            </div>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="fb" class="field-label">Feedback for your team</label>
            <textarea id="fb" name="fb" rows="4" class="field-input" maxlength="5000" [(ngModel)]="feedback"></textarea>
          </div>
          <div class="flex flex-row justify-end gap-2">
            <button type="button" class="btn-secondary" (click)="closing.set(null)">Cancel</button>
            <button type="submit" class="btn-primary w-auto" [disabled]="busy()">Mark as completed</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class InterviewsComponent {
  private readonly me = inject(MeApi);
  private readonly hiring = inject(HiringApi);
  private readonly toasts = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly employer = computed(() => this.auth.role() === 'EMPLOYER');
  protected readonly modes = INTERVIEW_MODES;
  protected readonly providers = PROVIDERS;
  protected readonly statuses = INTERVIEW_STATUSES;

  protected readonly tab = signal<'upcoming' | 'past'>('upcoming');
  protected readonly list = rxResource({ stream: () => this.me.interviews() });
  protected readonly error = computed(() => errorMessage(this.list.error()));
  protected readonly shown = computed(() => {
    const all = this.list.value() ?? [];
    const soon = Date.now() - 2 * 3600_000;
    return this.tab() === 'upcoming'
      ? all.filter((i) => i.status === 'SCHEDULED' && new Date(i.scheduledAt).getTime() >= soon)
      : all.filter((i) => i.status !== 'SCHEDULED' || new Date(i.scheduledAt).getTime() < soon).reverse();
  });

  protected readonly closing = signal<Interview | null>(null);
  protected readonly rating = signal(0);
  protected readonly feedback = signal('');
  protected readonly busy = signal(false);

  protected day(iso: string): string {
    return new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  protected hour(iso: string): string {
    return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  protected readonly when = dateTime;

  protected complete(i: Interview): void {
    this.busy.set(true);
    this.hiring.completeInterview(i.id, this.feedback().trim() || null, this.rating() || null).subscribe({
      next: () => this.done('Interview marked as completed'),
      error: (err) => this.failed(err),
    });
  }

  protected noShow(i: Interview): void {
    if (!confirm(`${i.candidateName} did not show up?`)) return;
    this.hiring.noShow(i.id).subscribe({ next: () => this.done('Marked as no-show'), error: (err) => this.failed(err) });
  }

  protected cancel(i: Interview): void {
    if (!confirm(`Cancel the interview with ${i.candidateName}? They get a notification.`)) return;
    this.hiring.cancelInterview(i.id).subscribe({ next: () => this.done('Interview cancelled'), error: (err) => this.failed(err) });
  }

  private done(message: string): void {
    this.busy.set(false);
    this.closing.set(null);
    this.rating.set(0);
    this.feedback.set('');
    this.toasts.success(message);
    this.list.reload();
  }

  private failed(err: unknown): void {
    this.busy.set(false);
    this.toasts.error(err);
  }
}
