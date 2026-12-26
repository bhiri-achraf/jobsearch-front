import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CandidateApi } from '../../core/api/api.service';
import { QUESTION_TYPES } from '../../core/api/labels';
import { CandidateAttempt } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { ToastService } from '../../shared/ui/toasts.component';

type SaveState = 'saving' | 'saved' | 'error';

// before a submit, how long we wait for answers that are still being saved
const MAX_WAIT = 10_000;

// /candidate/attempts/:id — taking the test.
// The deadline belongs to the server: the countdown uses the server's clock (serverNow), not the PC's.
// Each answer is saved on its own (choices at once, text a moment after typing stops).
@Component({
  selector: 'app-attempt',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    @if (attempt.isLoading() && !attempt.hasValue()) {
      <div class="card h-64 animate-pulse bg-stone-100/60"></div>
    } @else if (attempt.error()) {
      <p class="alert-error" role="alert">{{ error() }}</p>
    } @else if (attempt.value(); as a) {
      <div class="mx-auto flex max-w-3xl flex-col gap-6">
        <header class="sticky top-16 z-20 -mx-4 flex flex-row flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <div class="flex flex-col">
            <h1 class="text-lg font-semibold text-stone-900">{{ a.title }}</h1>
            <span class="text-xs text-stone-500">{{ answered() }} of {{ a.questions.length }} answered</span>
          </div>
          @if (a.status === 'IN_PROGRESS') {
            <div class="flex flex-row items-center gap-3">
              <span class="flex flex-row items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-lg font-semibold"
                [class]="remaining() < 60 ? 'bg-red-100 text-red-800' : 'bg-white text-stone-900'" role="timer" aria-live="off">
                <app-icon name="clock" class="size-4" /> {{ clock() }}
              </span>
              <button type="button" class="btn-primary w-auto" [disabled]="submitting()" (click)="submit(false)">Submit</button>
            </div>
          }
        </header>

        @if (a.status !== 'IN_PROGRESS') {
          <div class="card flex flex-col items-center gap-3 p-8 text-center">
            <app-icon name="check" class="size-10 text-emerald-600" />
            <h2 class="text-lg font-semibold text-stone-900">
              {{ a.status === 'EXPIRED' ? 'Time ran out before any answer was saved' : 'Your test is submitted' }}
            </h2>
            @if (a.status === 'GRADED') {
              <p class="text-sm text-stone-600">Score {{ a.totalScore }} / {{ a.maxScore }} · {{ a.passed ? 'Passed' : 'Not passed' }}</p>
            } @else if (a.status === 'SUBMITTED') {
              <p class="text-sm text-stone-600">Some answers are read by the recruiter: your score shows up once they're graded.</p>
            }
            <a [routerLink]="['/candidate/applications', a.applicationId]" class="btn-secondary">Back to the application</a>
          </div>
        } @else {
          @if (a.instructions) { <p class="alert-info whitespace-pre-line">{{ a.instructions }}</p> }

          @for (q of a.questions; track q.id; let i = $index) {
            <section class="card flex flex-col gap-4 p-5" [attr.aria-labelledby]="'q' + q.id">
              <div class="flex flex-row items-start justify-between gap-3">
                <h2 [id]="'q' + q.id" class="text-sm font-medium whitespace-pre-line text-stone-900">{{ i + 1 }}. {{ q.prompt }}</h2>
                <span class="shrink-0 text-xs text-stone-500">{{ q.points }} pt · {{ types[q.type] }}</span>
              </div>

              @if (q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE') {
                <div class="flex flex-col gap-2" role="group">
                  @for (o of q.options; track o.id) {
                    <label class="flex cursor-pointer flex-row items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors hover:bg-stone-50"
                      [class]="isPicked(q.id, o.id) ? 'border-brand-600 bg-brand-50' : 'border-stone-200'">
                      <input [type]="q.type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'" [name]="'q' + q.id" class="accent-brand-600"
                        [checked]="isPicked(q.id, o.id)" [disabled]="submitting()" (change)="pick(q.id, o.id, q.type === 'SINGLE_CHOICE')" />
                      {{ o.label }}
                    </label>
                  }
                </div>
              } @else {
                <textarea rows="6" class="field-input" [class.font-mono]="q.type === 'CODING'" maxlength="20000"
                  [placeholder]="q.type === 'CODING' ? 'Your code (' + (q.codeLanguage || 'any language') + ')' : 'Your answer'"
                  [value]="textOf(q.id)" [disabled]="submitting()" (input)="type(q.id, $any($event.target).value)" (blur)="flush(q.id)"></textarea>
              }

              <span class="text-[11px]" [class]="saveState()[q.id] === 'error' ? 'text-red-600' : 'text-stone-400'">
                @switch (saveState()[q.id]) {
                  @case ('saving') { Saving… }
                  @case ('saved') { Saved }
                  @case ('error') { Not saved, try again }
                }
              </span>
            </section>
          }

          <button type="button" class="btn-primary self-end" [disabled]="submitting()" (click)="submit(false)">Submit the test</button>
        }
      </div>
    }
  `,
})
export class AttemptComponent {
  private readonly api = inject(CandidateApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  readonly id = input.required<string>();
  protected readonly types = QUESTION_TYPES;

  protected readonly attempt = rxResource({
    params: () => Number(this.id()),
    stream: ({ params }) => this.api.attempt(params),
  });
  protected readonly error = computed(() => errorMessage(this.attempt.error()));

  // my answers on this page; filled from the server once loaded
  private readonly choices = signal<Record<number, number[]>>({});
  private readonly texts = signal<Record<number, string>>({});
  protected readonly saveState = signal<Record<number, SaveState>>({});
  protected readonly submitting = signal(false);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly saves = new Set<Promise<void>>();   // the answers on their way to the server

  // the server's clock: now = Date.now() + offset
  private offset = 0;
  private readonly now = signal(Date.now());
  protected readonly remaining = computed(() => {
    const a = this.attempt.hasValue() ? this.attempt.value() : undefined;
    return a ? Math.max(0, Math.floor((new Date(a.deadlineAt).getTime() - this.now()) / 1000)) : 0;
  });
  protected readonly clock = computed(() => {
    const s = this.remaining();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  protected readonly answered = computed(() => {
    const a = this.attempt.value();
    if (!a) return 0;
    return a.questions.filter((q) => (this.choices()[q.id]?.length ?? 0) > 0 || (this.texts()[q.id] ?? '').trim()).length;
  });

  private loadedId: number | null = null;
  private autoSubmitted = false;   // only one automatic submit, even if it fails

  constructor() {
    const tick = setInterval(() => {
      const a = this.attempt.hasValue() ? this.attempt.value() : undefined;
      if (a && this.loadedId !== a.id) this.load(a);
      this.now.set(Date.now() + this.offset);
      if (a?.status === 'IN_PROGRESS' && this.remaining() === 0 && !this.submitting() && !this.autoSubmitted) {
        this.autoSubmitted = true;
        this.submit(true);   // time is up: what is saved counts
      }
    }, 500);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(tick);
      this.timers.forEach((t) => clearTimeout(t));
    });
  }

  private load(a: CandidateAttempt): void {
    this.loadedId = a.id;
    this.offset = new Date(a.serverNow).getTime() - Date.now();
    this.choices.set(Object.fromEntries(a.questions.map((q) => [q.id, q.selectedOptionIds])));
    this.texts.set(Object.fromEntries(a.questions.map((q) => [q.id, q.textAnswer ?? q.starterCode ?? ''])));
  }

  protected isPicked(qid: number, oid: number): boolean {
    return this.choices()[qid]?.includes(oid) ?? false;
  }

  protected textOf(qid: number): string {
    return this.texts()[qid] ?? '';
  }

  protected pick(qid: number, oid: number, single: boolean): void {
    const current = this.choices()[qid] ?? [];
    const next = single ? [oid] : current.includes(oid) ? current.filter((x) => x !== oid) : [...current, oid];
    this.choices.update((c) => ({ ...c, [qid]: next }));
    this.save(qid, { optionIds: next });
  }

  protected type(qid: number, value: string): void {
    this.texts.update((t) => ({ ...t, [qid]: value }));
    clearTimeout(this.timers.get(qid));
    this.timers.set(qid, setTimeout(() => this.flush(qid), 1200));
  }

  protected flush(qid: number): void {
    clearTimeout(this.timers.get(qid));
    this.timers.delete(qid);
    if (this.attempt.value()?.status === 'IN_PROGRESS') {
      this.save(qid, { textAnswer: this.texts()[qid] ?? '' });
    }
  }

  private save(qid: number, body: { optionIds?: number[]; textAnswer?: string }): void {
    this.saveState.update((s) => ({ ...s, [qid]: 'saving' }));
    const save = firstValueFrom(this.api.saveAnswer(Number(this.id()), qid, body))
      .then(() => this.saveState.update((s) => ({ ...s, [qid]: 'saved' as const })))
      .catch((err) => {
        this.saveState.update((s) => ({ ...s, [qid]: 'error' as const }));
        this.toasts.error(err);
      })
      .finally(() => this.saves.delete(save));
    this.saves.add(save);
  }

  // true when every answer is on the server. After a submit it refuses them, so this comes first.
  private async saveEverything(): Promise<boolean> {
    // text still waiting for its debounce
    [...this.timers.keys()].forEach((qid) => this.flush(qid));
    // answers that failed before: one more try
    for (const q of this.attempt.value()?.questions ?? []) {
      if (this.saveState()[q.id] === 'error') {
        const choice = q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE';
        this.save(q.id, choice ? { optionIds: this.choices()[q.id] ?? [] } : { textAnswer: this.textOf(q.id) });
      }
    }
    await Promise.race([Promise.all(this.saves), new Promise((done) => setTimeout(done, MAX_WAIT))]);
    return Object.values(this.saveState()).every((state) => state === 'saved');
  }

  protected async submit(timeUp: boolean): Promise<void> {
    if (!timeUp && !confirm('Submit the test? You can\'t change your answers after.')) return;
    this.submitting.set(true);
    const saved = await this.saveEverything();
    // when the time is up there is no second chance: what is saved counts
    if (!saved && !timeUp) {
      this.submitting.set(false);
      this.toasts.error('Not submitted: some answers are not saved yet. Check your connection and try again.');
      return;
    }
    this.api.submitAttempt(Number(this.id())).subscribe({
      next: () => {
        this.toasts.success(timeUp ? 'Time is up: your test was submitted' : 'Test submitted');
        this.attempt.reload();
        this.submitting.set(false);
      },
      error: (err) => {
        this.submitting.set(false);
        this.toasts.error(err);
        this.attempt.reload();
      },
    });
  }
}
