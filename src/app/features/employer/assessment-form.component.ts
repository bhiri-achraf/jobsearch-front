import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HiringApi } from '../../core/api/api.service';
import { QUESTION_TYPES, entries } from '../../core/api/labels';
import { AssessmentRequest, QuestionType } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { ToastService } from '../../shared/ui/toasts.component';

interface OptionDraft {
  label: string;
  correct: boolean;
}

interface QuestionDraft {
  key: number;           // for @for tracking: questions move around
  type: QuestionType;
  prompt: string;
  points: number;
  codeLanguage: string;
  starterCode: string;
  options: OptionDraft[];
}

let nextKey = 1;

function blankQuestion(type: QuestionType = 'SINGLE_CHOICE'): QuestionDraft {
  return {
    key: nextKey++,
    type,
    prompt: '',
    points: 1,
    codeLanguage: '',
    starterCode: '',
    options: type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE'
      ? [{ label: '', correct: true }, { label: '', correct: false }]
      : [],
  };
}

// /employer/assessments/new and /employer/assessments/:id — the test builder.
// The whole test is sent at once (PUT replaces it): the order on screen is the order saved.
@Component({
  selector: 'app-assessment-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <a routerLink="/employer/assessments" class="mb-6 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
      <app-icon name="chevron-left" class="size-4" /> Tests
    </a>

    @if (!ready()) {
      <div class="card h-64 animate-pulse bg-stone-100/60"></div>
    } @else {
      <div class="mx-auto flex max-w-3xl flex-col gap-6">
        <h1 class="text-2xl font-semibold tracking-tight text-stone-900">{{ id() ? 'Edit test' : 'New test' }}</h1>

        @if (locked()) {
          <div class="alert-info flex flex-row flex-wrap items-center justify-between gap-3">
            <span>{{ attemptCount() }} candidate(s) already took this test, so its questions can't change.</span>
            <button type="button" class="btn-secondary" (click)="duplicate()">Duplicate to edit</button>
          </div>
        }

        <fieldset class="card flex flex-col gap-4 p-5" [disabled]="locked()">
          <div class="flex flex-col gap-1.5">
            <label for="title" class="field-label">Title</label>
            <input id="title" class="field-input" maxlength="200" [(ngModel)]="title" placeholder="Java & Spring basics" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="instr" class="field-label">Instructions <span class="font-normal text-stone-400">(optional)</span></label>
            <textarea id="instr" rows="2" class="field-input" maxlength="5000" [(ngModel)]="instructions"></textarea>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label for="dur" class="field-label">Duration (minutes)</label>
              <input id="dur" type="number" min="5" max="480" class="field-input" [(ngModel)]="duration" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="pass" class="field-label">Pass mark (%)</label>
              <input id="pass" type="number" min="0" max="100" class="field-input" [(ngModel)]="passPercent" />
            </div>
          </div>
        </fieldset>

        @for (q of questions; track q.key; let i = $index; let first = $first; let last = $last) {
          <fieldset class="card flex flex-col gap-4 p-5" [disabled]="locked()">
            <div class="flex flex-row flex-wrap items-center gap-2">
              <span class="text-sm font-semibold text-stone-900">Question {{ i + 1 }}</span>
              <select class="filter-select ml-auto" [ngModel]="q.type" (ngModelChange)="changeType(q, $event)" [attr.aria-label]="'Type of question ' + (i + 1)">
                @for (t of types; track t.key) { <option [value]="t.key">{{ t.value }}</option> }
              </select>
              <label class="flex flex-row items-center gap-1.5 text-sm text-stone-600">
                <input type="number" min="0.5" max="100" step="0.5" class="field-input w-20" [(ngModel)]="q.points" [attr.aria-label]="'Points for question ' + (i + 1)" /> pts
              </label>
              <button type="button" class="icon-btn" aria-label="Move up" [disabled]="first" (click)="move(i, -1)"><app-icon name="arrow-up" class="size-4" /></button>
              <button type="button" class="icon-btn" aria-label="Move down" [disabled]="last" (click)="move(i, 1)"><app-icon name="arrow-down" class="size-4" /></button>
              <button type="button" class="icon-btn text-red-700" aria-label="Delete question" [disabled]="questions.length === 1" (click)="removeQuestion(i)"><app-icon name="trash" class="size-4" /></button>
            </div>

            <textarea rows="2" class="field-input" maxlength="5000" placeholder="The question" [(ngModel)]="q.prompt" [attr.aria-label]="'Question ' + (i + 1)"></textarea>

            @if (q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE') {
              <div class="flex flex-col gap-2">
                <span class="text-xs text-stone-500">{{ q.type === 'SINGLE_CHOICE' ? 'Tick the one right answer' : 'Tick every right answer' }}</span>
                @for (o of q.options; track $index; let j = $index) {
                  <div class="flex flex-row items-center gap-2">
                    <input [type]="q.type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'" class="size-4 accent-brand-600" [name]="'correct-' + q.key"
                      [checked]="o.correct" (change)="toggleCorrect(q, j)" [attr.aria-label]="'Option ' + (j + 1) + ' is correct'" />
                    <input class="field-input flex-1" maxlength="500" [placeholder]="'Option ' + (j + 1)" [(ngModel)]="o.label" />
                    <button type="button" class="icon-btn" aria-label="Remove option" [disabled]="q.options.length <= 2" (click)="q.options.splice(j, 1)"><app-icon name="x" class="size-4" /></button>
                  </div>
                }
                @if (q.options.length < 10) {
                  <button type="button" class="btn-ghost self-start" (click)="q.options.push({ label: '', correct: false })"><app-icon name="plus" class="size-4" /> Option</button>
                }
              </div>
            } @else if (q.type === 'CODING') {
              <input class="field-input" maxlength="30" placeholder="Language (java, sql…)" [(ngModel)]="q.codeLanguage" />
              <textarea rows="4" class="field-input font-mono text-xs" placeholder="Starter code (optional)" [(ngModel)]="q.starterCode"></textarea>
            } @else {
              <p class="text-xs text-stone-500">The candidate writes an answer; you grade it after they submit.</p>
            }
          </fieldset>
        }

        @if (!locked()) {
          <button type="button" class="btn-secondary self-start" [disabled]="questions.length >= 50" (click)="questions.push(blank())">
            <app-icon name="plus" class="size-4" /> Add a question
          </button>
        }

        @if (error()) { <p class="alert-error" role="alert">{{ error() }}</p> }

        <div class="flex flex-row justify-end gap-2 border-t border-stone-200 pt-5">
          <a routerLink="/employer/assessments" class="btn-secondary">Cancel</a>
          <button type="button" class="btn-primary w-auto" [disabled]="saving() || locked()" (click)="save()">Save test</button>
        </div>
      </div>
    }
  `,
})
export class AssessmentFormComponent implements OnInit {
  private readonly api = inject(HiringApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  readonly id = input<string>();

  protected readonly types = entries(QUESTION_TYPES);
  protected readonly blank = () => blankQuestion();

  protected title = '';
  protected instructions = '';
  protected duration = 20;
  protected passPercent = 50;
  protected questions: QuestionDraft[] = [blankQuestion()];

  protected readonly ready = signal(false);
  protected readonly locked = signal(false);
  protected readonly attemptCount = signal(0);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.id();
    if (!id) {
      this.ready.set(true);
      return;
    }
    this.api.assessment(Number(id)).subscribe({
      next: (a) => {
        this.title = a.title;
        this.instructions = a.instructions ?? '';
        this.duration = a.durationMinutes;
        this.passPercent = a.passPercent;
        this.questions = a.questions.map((q) => ({
          key: nextKey++,
          type: q.type,
          prompt: q.prompt,
          points: q.points,
          codeLanguage: q.codeLanguage ?? '',
          starterCode: q.starterCode ?? '',
          options: q.options.map((o) => ({ label: o.label, correct: o.correct })),
        }));
        this.attemptCount.set(a.attemptCount);
        this.locked.set(a.attemptCount > 0);
        this.ready.set(true);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.ready.set(true);
      },
    });
  }

  protected changeType(q: QuestionDraft, type: QuestionType): void {
    const choice = type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE';
    q.type = type;
    if (!choice) {
      q.options = [];
    } else if (q.options.length < 2) {
      q.options = [{ label: '', correct: true }, { label: '', correct: false }];
    } else if (type === 'SINGLE_CHOICE') {
      const first = q.options.findIndex((o) => o.correct);
      q.options.forEach((o, i) => (o.correct = i === Math.max(0, first)));
    }
  }

  protected toggleCorrect(q: QuestionDraft, j: number): void {
    if (q.type === 'SINGLE_CHOICE') {
      q.options.forEach((o, i) => (o.correct = i === j));
    } else {
      q.options[j].correct = !q.options[j].correct;
    }
  }

  protected move(i: number, delta: number): void {
    const [q] = this.questions.splice(i, 1);
    this.questions.splice(i + delta, 0, q);
  }

  protected removeQuestion(i: number): void {
    this.questions.splice(i, 1);
  }

  protected duplicate(): void {
    this.api.duplicateAssessment(Number(this.id())).subscribe({
      next: (copy) => {
        this.toasts.success('Copy created: you can edit it');
        this.router.navigate(['/employer/assessments', copy.id]).then(() => location.reload());
      },
      error: (err) => this.toasts.error(err),
    });
  }

  protected save(): void {
    const body: AssessmentRequest = {
      title: this.title.trim(),
      instructions: this.instructions.trim() || null,
      durationMinutes: Number(this.duration),
      passPercent: Number(this.passPercent),
      questions: this.questions.map((q) => ({
        type: q.type,
        prompt: q.prompt.trim(),
        points: Number(q.points),
        codeLanguage: q.type === 'CODING' ? q.codeLanguage.trim() || null : null,
        starterCode: q.type === 'CODING' ? q.starterCode || null : null,
        options: q.options.map((o) => ({ label: o.label.trim(), correct: o.correct })),
      })),
    };
    // the obvious mistakes, before the round trip (the server checks everything again)
    if (!body.title) return this.error.set('Give the test a title.');
    const empty = body.questions.findIndex((q) => !q.prompt || q.options.some((o) => !o.label));
    if (empty >= 0) return this.error.set(`Question ${empty + 1}: fill in the question and every option.`);

    this.saving.set(true);
    this.error.set(null);
    const id = this.id();
    const call = id ? this.api.updateAssessment(Number(id), body) : this.api.createAssessment(body);
    call.subscribe({
      next: () => {
        this.toasts.success('Test saved');
        this.router.navigateByUrl('/employer/assessments');
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
