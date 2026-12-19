import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { EmployerApi, HiringApi, PublicApi } from '../../core/api/api.service';
import { CONTRACT_TYPES, LEVELS, WORK_MODES, entries } from '../../core/api/labels';
import { ContractType, ExperienceLevel, Job, JobRequest, WorkMode } from '../../core/api/models';
import { errorMessage, fieldErrors } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /employer/jobs/new and /employer/jobs/:id/edit
@Component({
  selector: 'app-job-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, IconComponent],
  template: `
    <a routerLink="/employer/jobs" class="mb-6 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
      <app-icon name="chevron-left" class="size-4" /> Jobs
    </a>

    <form class="flex flex-col gap-6" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">{{ id() ? 'Edit job' : 'New job' }}</h1>
          <p class="text-sm text-stone-500">
            @if (status() === 'PUBLISHED') { This job is live: changes show at once. }
            @else { Saved as a draft. Publish it from the job list when it's ready. }
          </p>
        </div>
        <div class="flex flex-row gap-2">
          <a routerLink="/employer/jobs" class="btn-ghost">Cancel</a>
          <button type="submit" class="btn-dark" [disabled]="saving() || loading()">
            @if (saving()) { <span class="spinner"></span> } {{ id() ? 'Save changes' : 'Create draft' }}
          </button>
        </div>
      </header>

      @if (error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      }

      @if (loading()) {
        <div class="card h-96 animate-pulse bg-stone-100/60"></div>
      } @else {
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem]">
          <section class="card flex flex-col gap-5 p-5">
            <div class="flex flex-col gap-1.5">
              <label for="title" class="field-label">Job title</label>
              <input id="title" formControlName="title" class="field-input" maxlength="200" placeholder="Senior Java developer" [attr.aria-invalid]="bad('title')" />
              @if (bad('title')) { <p class="field-error">{{ errors()['title'] || 'A title is required.' }}</p> }
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="description" class="field-label">Description</label>
              <textarea id="description" rows="14" formControlName="description" class="field-input" maxlength="20000"
                placeholder="The team, the mission, what you'll do, what we offer…" [attr.aria-invalid]="bad('description')"></textarea>
              @if (bad('description')) { <p class="field-error">{{ errors()['description'] || 'A description is required.' }}</p> }
            </div>

            <!-- skills -->
            <div class="flex flex-col gap-2">
              <span class="field-label">Skills</span>
              @if (skills().length) {
                <ul class="flex flex-row flex-wrap gap-2">
                  @for (s of skills(); track s.name; let i = $index) {
                    <li class="chip gap-2 py-1" [class.border-brand-300]="s.required" [class.bg-brand-50]="s.required">
                      <button type="button" class="cursor-pointer" [title]="s.required ? 'Required: click for nice-to-have' : 'Nice-to-have: click for required'" (click)="toggleRequired(i)">
                        {{ s.name }} · <span class="text-[11px]" [class]="s.required ? 'text-brand-700' : 'text-stone-500'">{{ s.required ? 'required' : 'nice to have' }}</span>
                      </button>
                      <button type="button" class="chip-remove" [attr.aria-label]="'Remove ' + s.name" (click)="removeSkill(i)"><app-icon name="x" class="size-3" /></button>
                    </li>
                  }
                </ul>
              }
              <div class="flex flex-row gap-2">
                <label for="skill" class="sr-only">Add a skill</label>
                <input #skillInput id="skill" class="field-input" maxlength="60" placeholder="e.g. Spring Boot, then Enter" [ngModelOptions]="{ standalone: true }"
                  [(ngModel)]="newSkill" (keydown.enter)="$event.preventDefault(); addSkill(skillInput)" />
                <button type="button" class="btn-secondary" [disabled]="!newSkill().trim()" (click)="addSkill(skillInput)">Add</button>
              </div>
              <p class="field-hint">Click a skill to switch it between required and nice-to-have. 30 at most.</p>
            </div>
          </section>

          <aside class="flex flex-col gap-6">
            <section class="card flex flex-col gap-4 p-5">
              <h2 class="text-sm font-semibold text-stone-900">Details</h2>
              <div class="flex flex-col gap-1.5">
                <label for="location" class="field-label">Location</label>
                <input id="location" formControlName="location" class="field-input" maxlength="150" placeholder="Tunis" />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="workMode" class="field-label">Work mode</label>
                <select id="workMode" formControlName="workMode" class="field-input">
                  @for (m of modes; track m.key) { <option [value]="m.key">{{ m.value }}</option> }
                </select>
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="contractType" class="field-label">Contract</label>
                <select id="contractType" formControlName="contractType" class="field-input">
                  @for (c of contracts; track c.key) { <option [value]="c.key">{{ c.value }}</option> }
                </select>
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="level" class="field-label">Experience level</label>
                <select id="level" formControlName="experienceLevel" class="field-input">
                  <option value="">Not specified</option>
                  @for (l of levels; track l.key) { <option [value]="l.key">{{ l.value }}</option> }
                </select>
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="category" class="field-label">Category</label>
                <select id="category" formControlName="categoryId" class="field-input">
                  <option [ngValue]="null">None</option>
                  @for (c of (categories.hasValue() ? categories.value() : []); track c.id) { <option [ngValue]="c.id">{{ c.name }}</option> }
                </select>
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="assessment" class="field-label">Test <span class="font-normal text-stone-400">(optional)</span></label>
                <select id="assessment" formControlName="assessmentId" class="field-input">
                  <option [ngValue]="null">No test</option>
                  @for (a of (assessments.hasValue() ? assessments.value() : []); track a.id) { <option [ngValue]="a.id">{{ a.title }} · {{ a.durationMinutes }} min</option> }
                  @if (archivedTest(); as t) { <option [ngValue]="t.id">{{ t.title }} (archived)</option> }
                </select>
                <p class="field-hint">Sent when you move an applicant to “Assessment”. <a routerLink="/employer/assessments/new" class="link">Build one</a></p>
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="closesAt" class="field-label">Apply before <span class="font-normal text-stone-400">(optional)</span></label>
                <input id="closesAt" type="date" formControlName="closesAt" class="field-input" [min]="tomorrow" [attr.aria-invalid]="!!errors()['closesAt']" />
                @if (errors()['closesAt']) { <p class="field-error">{{ errors()['closesAt'] }}</p> }
              </div>
            </section>

            <section class="card flex flex-col gap-4 p-5">
              <h2 class="text-sm font-semibold text-stone-900">Salary <span class="font-normal text-stone-400">(per month, optional)</span></h2>
              <div class="grid grid-cols-2 gap-3">
                <div class="flex flex-col gap-1.5">
                  <label for="salaryMin" class="field-label">From</label>
                  <input id="salaryMin" type="number" min="0" step="100" formControlName="salaryMin" class="field-input" />
                </div>
                <div class="flex flex-col gap-1.5">
                  <label for="salaryMax" class="field-label">To</label>
                  <input id="salaryMax" type="number" min="0" step="100" formControlName="salaryMax" class="field-input" [attr.aria-invalid]="salaryWrong()" />
                </div>
              </div>
              @if (salaryWrong()) { <p class="field-error">“To” must be at least “From”.</p> }
              <div class="flex flex-col gap-1.5">
                <label for="currency" class="field-label">Currency</label>
                <input id="currency" formControlName="currency" class="field-input uppercase" maxlength="3" placeholder="TND" [attr.aria-invalid]="!!errors()['currency']" />
                @if (errors()['currency']) { <p class="field-error">{{ errors()['currency'] }}</p> }
              </div>
            </section>
          </aside>
        </div>
      }
    </form>
  `,
})
export class JobFormComponent implements OnInit {
  private readonly api = inject(EmployerApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  readonly id = input<string>(); // undefined on /new

  protected readonly modes = entries(WORK_MODES);
  protected readonly contracts = entries(CONTRACT_TYPES);
  protected readonly levels = entries(LEVELS);
  protected readonly tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.maxLength(20000)]],
    location: [''],
    workMode: ['ONSITE' as WorkMode],
    contractType: ['FULL_TIME' as ContractType],
    experienceLevel: ['' as ExperienceLevel | ''],
    salaryMin: [null as number | null],
    salaryMax: [null as number | null],
    currency: ['TND'],
    closesAt: [''],
    categoryId: [null as number | null],
    assessmentId: [null as number | null],
  });

  private readonly publicApi = inject(PublicApi);
  private readonly hiring = inject(HiringApi);
  protected readonly categories = rxResource({ stream: () => this.publicApi.categories() });
  protected readonly assessments = rxResource({ stream: () => this.hiring.assessments() });
  // the job's test may be archived since: still shown so saving keeps it
  private readonly currentTest = signal<{ id: number; title: string } | null>(null);
  protected readonly archivedTest = computed(() => {
    const t = this.currentTest();
    return t && !((this.assessments.hasValue() ? this.assessments.value() : [])).some((a) => a.id === t.id) ? t : null;
  });

  protected readonly skills = signal<{ name: string; required: boolean }[]>([]);
  protected readonly newSkill = signal('');
  protected readonly status = signal<Job['status'] | null>(null);

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errors = signal<Record<string, string>>({});
  private readonly values = signal(this.form.getRawValue());
  protected readonly salaryWrong = computed(() => {
    const { salaryMin, salaryMax } = this.values();
    return salaryMin !== null && salaryMax !== null && salaryMax < salaryMin;
  });

  constructor() {
    this.form.valueChanges.subscribe(() => this.values.set(this.form.getRawValue()));
  }

  // inputs (the :id route param) are set by now, not yet in the constructor
  ngOnInit(): void {
    const id = this.id();
    if (id) {
      this.load(Number(id));
    }
  }

  private load(id: number): void {
    this.loading.set(true);
    this.api.job(id).subscribe({
      next: (job) => {
        this.form.reset({
          title: job.title,
          description: job.description,
          location: job.location ?? '',
          workMode: job.workMode,
          contractType: job.contractType,
          experienceLevel: job.experienceLevel ?? '',
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
          currency: job.currency ?? '',
          closesAt: job.closesAt ? job.closesAt.slice(0, 10) : '',
          categoryId: job.categoryId,
          assessmentId: job.assessmentId,
        });
        this.currentTest.set(job.assessmentId ? { id: job.assessmentId, title: job.assessmentTitle ?? 'Test' } : null);
        this.skills.set(job.skills.map((s) => ({ name: s.name, required: s.required })));
        this.status.set(job.status);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  protected bad(name: 'title' | 'description'): boolean {
    const c = this.form.controls[name];
    return (c.invalid && c.touched) || !!this.errors()[name];
  }

  // reads and clears the input itself: Enter can come before the signal reaches the view
  protected addSkill(input: HTMLInputElement): void {
    const name = input.value.trim();
    if (!name) return;
    if (this.skills().some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      this.toasts.error(`${name} is already listed`);
      return;
    }
    if (this.skills().length >= 30) {
      this.toasts.error('30 skills at most');
      return;
    }
    this.skills.update((list) => [...list, { name, required: true }]);
    input.value = '';
    this.newSkill.set('');
  }

  protected toggleRequired(i: number): void {
    this.skills.update((list) => list.map((s, j) => (j === i ? { ...s, required: !s.required } : s)));
  }

  protected removeSkill(i: number): void {
    this.skills.update((list) => list.filter((_, j) => j !== i));
  }

  protected save(): void {
    if (this.form.invalid || this.salaryWrong()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: JobRequest = {
      title: v.title.trim(),
      description: v.description.trim(),
      categoryId: v.categoryId,
      assessmentId: v.assessmentId,
      location: v.location.trim() || null,
      workMode: v.workMode,
      contractType: v.contractType,
      experienceLevel: v.experienceLevel || null,
      salaryMin: v.salaryMin ?? null,
      salaryMax: v.salaryMax ?? null,
      currency: v.currency.trim().toUpperCase() || null,
      // end of that day, in the user's time zone
      closesAt: v.closesAt ? new Date(v.closesAt + 'T23:59:59').toISOString() : null,
      skills: this.skills(),
    };
    const id = this.id();
    this.saving.set(true);
    this.error.set(null);
    this.errors.set({});
    (id ? this.api.updateJob(Number(id), body) : this.api.createJob(body)).subscribe({
      next: () => {
        this.toasts.success(id ? 'Job saved' : 'Draft created');
        this.router.navigateByUrl('/employer/jobs');
      },
      error: (err) => {
        this.saving.set(false);
        const fields = fieldErrors(err);
        this.errors.set(fields);
        this.error.set(Object.keys(fields).length ? Object.entries(fields).map(([k, m]) => `${k}: ${m}`).join(' · ') : errorMessage(err));
      },
    });
  }
}
