import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EmployerApi } from '../../core/api/api.service';
import { COMPANY_SIZES, entries } from '../../core/api/labels';
import { Company, CompanySize } from '../../core/api/models';
import { errorMessage, fieldErrors } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { CompanyLogoComponent } from '../../shared/ui/company-logo.component';
import { ToastService } from '../../shared/ui/toasts.component';

const LOGO_MAX = 2 * 1024 * 1024;

// /employer/company — the company profile. Only an OWNER can edit it.
@Component({
  selector: 'app-company',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, CompanyLogoComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Company</h1>
          <p class="text-sm text-stone-500">What candidates see on your jobs and your company page.</p>
        </div>
        @if (company(); as c) {
          <a [routerLink]="['/companies', c.slug]" class="btn-secondary"><app-icon name="eye" class="size-4" /> Public page</a>
        }
      </header>

      @if (company(); as c) {
        @if (!c.verified) {
          <div class="alert-info">
            <app-icon name="shield" class="mt-0.5 size-4" />
            <span>Your company isn't verified yet. You can write drafts, but an admin must verify the company before you can publish jobs.</span>
          </div>
        }
        @if (!isOwner()) {
          <div class="alert-info">
            <app-icon name="alert" class="mt-0.5 size-4" />
            <span>You're a recruiter here: only the owner can change the company profile.</span>
          </div>
        }

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-[18rem_1fr]">
          <section class="card flex flex-col items-center gap-4 p-6 text-center">
            <app-company-logo [name]="c.name" [url]="logoUrl()" class="size-28" [size]="112" />
            <div class="flex flex-col gap-1">
              <span class="flex flex-row items-center justify-center gap-1.5 font-semibold text-stone-900">
                {{ c.name }}
                @if (c.verified) { <app-icon name="badge-check" class="size-4 text-brand-600" /> }
              </span>
              <span class="text-xs text-stone-500">/companies/{{ c.slug }}</span>
            </div>
            @if (isOwner()) {
              <label class="btn-secondary cursor-pointer" [class.opacity-60]="uploading()">
                <app-icon name="upload" class="size-4" /> {{ c.hasLogo ? 'Change logo' : 'Upload logo' }}
                <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" (change)="uploadLogo($event)" [disabled]="uploading()" />
              </label>
              <p class="field-hint">PNG, JPG or WebP, 2 MB max.</p>
            }
          </section>

          <form class="card flex flex-col" [formGroup]="form" (ngSubmit)="save()" novalidate>
            <div class="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div class="flex flex-col gap-1.5 sm:col-span-2">
                <label for="name" class="field-label">Name</label>
                <input id="name" formControlName="name" class="field-input" maxlength="150" [attr.aria-invalid]="bad('name')" />
                @if (bad('name')) { <p class="field-error">{{ errors()['name'] || 'A name is required.' }}</p> }
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="industry" class="field-label">Industry</label>
                <input id="industry" formControlName="industry" class="field-input" maxlength="100" placeholder="Software" />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="size" class="field-label">Size</label>
                <select id="size" formControlName="sizeRange" class="field-input">
                  <option value="">Not specified</option>
                  @for (s of sizes; track s.key) { <option [value]="s.key">{{ s.value }}</option> }
                </select>
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="website" class="field-label">Website</label>
                <input id="website" type="url" formControlName="website" class="field-input" maxlength="255" placeholder="https://acme.com" [attr.aria-invalid]="!!errors()['website']" />
                @if (errors()['website']) { <p class="field-error">{{ errors()['website'] }}</p> }
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="address" class="field-label">Address</label>
                <input id="address" formControlName="address" class="field-input" maxlength="255" />
              </div>
              <div class="flex flex-col gap-1.5 sm:col-span-2">
                <label for="about" class="field-label">About</label>
                <textarea id="about" rows="6" formControlName="about" class="field-input" maxlength="5000" placeholder="What you do, your culture, why join…"></textarea>
              </div>
            </div>
            @if (isOwner()) {
              <footer class="flex flex-row items-center justify-end gap-3 border-t border-stone-100 px-5 py-3">
                @if (error()) { <span class="text-sm text-red-700">{{ error() }}</span> }
                <button type="submit" class="btn-dark" [disabled]="saving() || form.pristine">
                  @if (saving()) { <span class="spinner"></span> } Save
                </button>
              </footer>
            }
          </form>
        </div>
      } @else if (loadError()) {
        <p class="alert-error" role="alert">{{ loadError() }}</p>
      } @else {
        <div class="card h-72 animate-pulse bg-stone-100/60"></div>
      }
    </div>
  `,
})
export class CompanyComponent {
  private readonly api = inject(EmployerApi);
  private readonly toasts = inject(ToastService);

  protected readonly sizes = entries(COMPANY_SIZES);
  protected readonly company = signal<Company | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly isOwner = computed(() => this.company()?.memberRole === 'OWNER');
  // ?v= changes after an upload, so the browser doesn't show the old logo from its cache
  private readonly logoVersion = signal(0);
  protected readonly logoUrl = computed(() => {
    const c = this.company();
    return c?.hasLogo ? `/api/companies/${c.slug}/logo?v=${this.logoVersion()}` : null;
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    industry: [''],
    sizeRange: ['' as CompanySize | ''],
    website: [''],
    address: [''],
    about: [''],
  });
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errors = signal<Record<string, string>>({});

  constructor() {
    this.api.company().subscribe({
      next: (c) => this.show(c),
      error: (err) => this.loadError.set(errorMessage(err)),
    });
  }

  private show(c: Company): void {
    this.company.set(c);
    this.form.reset({
      name: c.name,
      industry: c.industry ?? '',
      sizeRange: c.sizeRange ?? '',
      website: c.website ?? '',
      address: c.address ?? '',
      about: c.about ?? '',
    });
    if (c.memberRole !== 'OWNER') {
      this.form.disable();
    }
  }

  protected bad(name: 'name'): boolean {
    const c = this.form.controls[name];
    return (c.invalid && c.touched) || !!this.errors()[name];
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const blank = (s: string) => s.trim() || null;
    this.saving.set(true);
    this.error.set(null);
    this.errors.set({});
    this.api
      .updateCompany({
        name: v.name.trim(),
        industry: blank(v.industry),
        sizeRange: v.sizeRange || null,
        website: blank(v.website),
        address: blank(v.address),
        about: blank(v.about),
      })
      .subscribe({
        next: (c) => {
          this.saving.set(false);
          this.show(c);
          this.toasts.success('Company saved');
        },
        error: (err) => {
          this.saving.set(false);
          this.errors.set(fieldErrors(err));
          this.error.set(Object.keys(fieldErrors(err)).length ? 'Check the fields in red.' : errorMessage(err));
        },
      });
  }

  protected uploadLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > LOGO_MAX) {
      this.toasts.error('The logo must be 2 MB or less');
      return;
    }
    this.uploading.set(true);
    this.api.uploadLogo(file).subscribe({
      next: (c) => {
        this.uploading.set(false);
        this.company.set(c);
        this.logoVersion.update((v) => v + 1);
        this.toasts.success('Logo updated');
      },
      error: (err) => {
        this.uploading.set(false);
        this.toasts.error(err);
      },
    });
  }
}
