import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CandidateApi } from '../../core/api/api.service';
import { CandidateSkill } from '../../core/api/models';
import { errorMessage, fieldErrors } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { ToastService } from '../../shared/ui/toasts.component';
import { ListConfig, ProfileListComponent, month } from './profile-list.component';

const LEVEL_NAMES = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'];

const span = (start: string | null, end: string | null, open = 'Present') =>
  start || end ? `${month(start) || '?'} – ${end ? month(end) : open}` : '';

// /candidate/profile — who I am, my skills, my experience, education and certifications
@Component({
  selector: 'app-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, IconComponent, ProfileListComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-col gap-1">
        <h1 class="text-2xl font-semibold tracking-tight text-stone-900">My profile</h1>
        <p class="text-sm text-stone-500">Recruiters see this when you apply.</p>
      </header>

      <!-- the basics -->
      <form class="card flex flex-col" [formGroup]="form" (ngSubmit)="saveProfile()" novalidate>
        <header class="flex flex-row items-center gap-2 border-b border-stone-100 px-5 py-4">
          <app-icon name="user" class="size-5 text-brand-600" />
          <h2 class="text-base font-semibold text-stone-900">About me</h2>
        </header>
        @if (loading()) {
          <div class="h-48 animate-pulse bg-stone-100/60"></div>
        } @else {
          <div class="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label for="fullName" class="field-label">Full name</label>
              <input id="fullName" formControlName="fullName" class="field-input" maxlength="150" [attr.aria-invalid]="bad('fullName')" />
              @if (bad('fullName')) { <p class="field-error">{{ errors()['fullName'] || 'Your name is required.' }}</p> }
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="headline" class="field-label">Headline</label>
              <input id="headline" formControlName="headline" class="field-input" maxlength="200" placeholder="Java developer, 3 years" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="location" class="field-label">Location</label>
              <input id="location" formControlName="location" class="field-input" maxlength="150" placeholder="Tunis" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="phone" class="field-label">Phone</label>
              <input id="phone" type="tel" formControlName="phone" class="field-input" maxlength="30" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="birthDate" class="field-label">Birth date</label>
              <input id="birthDate" type="date" formControlName="birthDate" class="field-input" [attr.aria-invalid]="!!errors()['birthDate']" />
              @if (errors()['birthDate']) { <p class="field-error">{{ errors()['birthDate'] }}</p> }
            </div>
            <label class="option-row self-end rounded-lg border border-stone-200">
              <span class="flex flex-col">
                <span class="text-sm font-medium text-stone-900">Open to work</span>
                <span class="text-xs text-stone-500">Tell recruiters you're looking.</span>
              </span>
              <input type="checkbox" role="switch" class="switch" formControlName="openToWork" />
            </label>
            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label for="bio" class="field-label">Bio</label>
              <textarea id="bio" rows="4" formControlName="bio" class="field-input" placeholder="A few lines about you…"></textarea>
            </div>
          </div>
          <footer class="flex flex-row items-center justify-end gap-3 border-t border-stone-100 px-5 py-3">
            @if (formError()) { <span class="text-sm text-red-700">{{ formError() }}</span> }
            <button type="submit" class="btn-dark" [disabled]="saving() || form.pristine">
              @if (saving()) { <span class="spinner"></span> } Save
            </button>
          </footer>
        }
      </form>

      <!-- skills -->
      <section class="card flex flex-col">
        <header class="flex flex-row items-center gap-2 border-b border-stone-100 px-5 py-4">
          <app-icon name="sparkles" class="size-5 text-brand-600" />
          <h2 class="text-base font-semibold text-stone-900">Skills</h2>
        </header>
        <div class="flex flex-col gap-4 p-5">
          @if (skills().length === 0) {
            <p class="text-sm text-stone-500">No skills yet. Add what you're good at: they help the matching.</p>
          } @else {
            <ul class="flex flex-col gap-2">
              @for (s of skills(); track s.name; let i = $index) {
                <li class="flex flex-row items-center gap-3 rounded-lg border border-stone-200 px-3 py-2">
                  <span class="min-w-0 flex-1 truncate text-sm font-medium text-stone-900">{{ s.name }}</span>
                  <div class="flex flex-row gap-1" role="radiogroup" [attr.aria-label]="'Level for ' + s.name">
                    @for (n of [1, 2, 3, 4, 5]; track n) {
                      <button type="button" class="h-2.5 w-6 cursor-pointer rounded-full transition-colors"
                        [class]="n <= s.level ? 'bg-brand-600' : 'bg-stone-200 hover:bg-stone-300'"
                        role="radio" [attr.aria-checked]="n === s.level" [attr.aria-label]="levelNames[n]" [title]="levelNames[n]"
                        (click)="setLevel(i, n)"></button>
                    }
                  </div>
                  <span class="hidden w-24 text-xs text-stone-500 sm:block">{{ levelNames[s.level] }}</span>
                  <button type="button" class="icon-btn size-8" [attr.aria-label]="'Remove ' + s.name" (click)="removeSkill(i)">
                    <app-icon name="x" class="size-4" />
                  </button>
                </li>
              }
            </ul>
          }
          <form class="flex flex-row gap-2" (ngSubmit)="addSkill(skillInput)">
            <label for="newSkill" class="sr-only">New skill</label>
            <input #skillInput id="newSkill" name="newSkill" class="field-input" maxlength="60" placeholder="e.g. Spring Boot" [(ngModel)]="newSkill" />
            <button type="submit" class="btn-secondary" [disabled]="!newSkill().trim()">Add</button>
          </form>
          <div class="flex flex-row justify-end">
            <button type="button" class="btn-dark" [disabled]="!skillsDirty() || savingSkills()" (click)="saveSkills()">
              @if (savingSkills()) { <span class="spinner"></span> } Save skills
            </button>
          </div>
        </div>
      </section>

      <app-profile-list [config]="experiences" />
      <app-profile-list [config]="educations" />
      <app-profile-list [config]="certifications" />
    </div>
  `,
})
export class ProfileComponent {
  private readonly api = inject(CandidateApi);
  private readonly toasts = inject(ToastService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    headline: [''],
    birthDate: [''],
    location: [''],
    phone: [''],
    bio: [''],
    openToWork: [false],
  });
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly formError = signal<string | null>(null);

  protected readonly levelNames = LEVEL_NAMES;
  protected readonly skills = signal<{ name: string; level: number }[]>([]);
  protected readonly newSkill = signal('');
  protected readonly skillsDirty = signal(false);
  protected readonly savingSkills = signal(false);

  protected readonly experiences: ListConfig = {
    kind: 'experiences',
    title: 'Experience',
    icon: 'briefcase',
    addLabel: 'Add experience',
    empty: 'No experience yet.',
    fields: [
      { key: 'jobTitle', label: 'Job title', type: 'text', required: true, max: 150 },
      { key: 'companyName', label: 'Company', type: 'text', required: true, max: 150 },
      { key: 'startDate', label: 'Start date', type: 'date', required: true },
      { key: 'endDate', label: 'End date', type: 'date', hint: 'Leave empty if you work there now.' },
      { key: 'description', label: 'What you did', type: 'textarea', max: 5000 },
    ],
    heading: (e) => e['jobTitle'],
    sub: (e) => e['companyName'],
    dates: (e) => span(e['startDate'], e['endDate']),
    body: (e) => e['description'],
  };

  protected readonly educations: ListConfig = {
    kind: 'educations',
    title: 'Education',
    icon: 'layers',
    addLabel: 'Add education',
    empty: 'No education yet.',
    fields: [
      { key: 'degree', label: 'Degree', type: 'text', required: true, max: 150 },
      { key: 'fieldOfStudy', label: 'Field of study', type: 'text', max: 150 },
      { key: 'institution', label: 'School', type: 'text', required: true, max: 150 },
      { key: 'startDate', label: 'Start date', type: 'date' },
      { key: 'endDate', label: 'End date', type: 'date' },
    ],
    heading: (e) => [e['degree'], e['fieldOfStudy']].filter(Boolean).join(', '),
    sub: (e) => e['institution'],
    dates: (e) => span(e['startDate'], e['endDate'], '?'),
  };

  protected readonly certifications: ListConfig = {
    kind: 'certifications',
    title: 'Certifications',
    icon: 'badge-check',
    addLabel: 'Add certification',
    empty: 'No certification yet.',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, max: 150 },
      { key: 'issuer', label: 'Issued by', type: 'text', required: true, max: 150 },
      { key: 'issueDate', label: 'Issue date', type: 'date' },
      { key: 'expirationDate', label: 'Expires', type: 'date' },
      { key: 'credentialUrl', label: 'Credential URL', type: 'url', max: 255 },
    ],
    heading: (c) => c['name'],
    sub: (c) => c['issuer'],
    dates: (c) => (c['issueDate'] ? `Issued ${month(c['issueDate'])}` : '') + (c['expirationDate'] ? ` · expires ${month(c['expirationDate'])}` : ''),
    body: (c) => c['credentialUrl'],
  };

  constructor() {
    this.api.profile().subscribe({
      next: (p) => {
        this.form.reset({
          fullName: p.fullName,
          headline: p.headline ?? '',
          birthDate: p.birthDate ?? '',
          location: p.location ?? '',
          phone: p.phone ?? '',
          bio: p.bio ?? '',
          openToWork: p.openToWork,
        });
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toasts.error(err);
      },
    });
    this.api.skills().subscribe({
      next: (skills: CandidateSkill[]) => this.skills.set(skills.map((s) => ({ name: s.name, level: s.level }))),
      error: (err) => this.toasts.error(err),
    });
  }

  protected bad(name: 'fullName'): boolean {
    const c = this.form.controls[name];
    return (c.invalid && c.touched) || !!this.errors()[name];
  }

  protected saveProfile(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const blank = (s: string) => s.trim() || null;
    this.saving.set(true);
    this.errors.set({});
    this.formError.set(null);
    this.api
      .updateProfile({
        fullName: v.fullName.trim(),
        headline: blank(v.headline),
        birthDate: v.birthDate || null,
        location: blank(v.location),
        phone: blank(v.phone),
        bio: blank(v.bio),
        openToWork: v.openToWork,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.form.markAsPristine();
          this.toasts.success('Profile saved');
        },
        error: (err) => {
          this.saving.set(false);
          this.errors.set(fieldErrors(err));
          this.formError.set(Object.keys(fieldErrors(err)).length ? 'Check the fields in red.' : errorMessage(err));
        },
      });
  }

  // reads and clears the input itself: Enter can come before the signal reaches the view
  protected addSkill(input: HTMLInputElement): void {
    const name = input.value.trim();
    if (!name) {
      return;
    }
    if (this.skills().some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      this.toasts.error(`${name} is already in your skills`);
      return;
    }
    if (this.skills().length >= 50) {
      this.toasts.error('50 skills at most');
      return;
    }
    this.skills.update((list) => [...list, { name, level: 3 }]);
    input.value = '';
    this.newSkill.set('');
    this.skillsDirty.set(true);
  }

  protected setLevel(index: number, level: number): void {
    this.skills.update((list) => list.map((s, i) => (i === index ? { ...s, level } : s)));
    this.skillsDirty.set(true);
  }

  protected removeSkill(index: number): void {
    this.skills.update((list) => list.filter((_, i) => i !== index));
    this.skillsDirty.set(true);
  }

  // PUT replaces the whole list
  protected saveSkills(): void {
    this.savingSkills.set(true);
    this.api.replaceSkills(this.skills()).subscribe({
      next: (saved) => {
        this.savingSkills.set(false);
        this.skillsDirty.set(false);
        this.skills.set(saved.map((s) => ({ name: s.name, level: s.level })));
        this.toasts.success('Skills saved');
      },
      error: (err) => {
        this.savingSkills.set(false);
        this.toasts.error(err);
      },
    });
  }
}
