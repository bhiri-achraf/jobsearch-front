import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, switchMap } from 'rxjs';
import { errorMessage, fieldErrors } from '../../core/auth/api-error';
import { AuthService, homeFor } from '../../core/auth/auth.service';
import { IconComponent } from '../../shared/icon/icon.component';

// Same rules as PasswordRules.isStrong() in the backend
const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{8,72}$/;

// /auth/register/candidate and /auth/register/employer: one form, the route says which
@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <section class="flex flex-col gap-8">
      <div class="flex flex-col gap-2 text-center">
        <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Create your account</h1>
        <p class="text-sm text-stone-500">Free, and it takes a minute.</p>
      </div>

      <!-- I am… -->
      <div class="grid grid-cols-2 gap-2 rounded-xl bg-stone-100 p-1" role="tablist">
        <a routerLink="/auth/register/candidate" role="tab" [attr.aria-selected]="!isEmployer()"
          class="flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
          [class]="!isEmployer() ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'">
          <app-icon name="user" class="size-4" /> I'm looking for a job
        </a>
        <a routerLink="/auth/register/employer" role="tab" [attr.aria-selected]="isEmployer()"
          class="flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
          [class]="isEmployer() ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'">
          <app-icon name="building" class="size-4" /> I'm hiring
        </a>
      </div>

      <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-5" novalidate>
        <div class="flex flex-col gap-1.5">
          <label for="name" class="field-label">{{ isEmployer() ? 'Company name' : 'Full name' }}</label>
          <input id="name" type="text" formControlName="name" [attr.autocomplete]="isEmployer() ? 'organization' : 'name'"
            [placeholder]="isEmployer() ? 'Acme Inc.' : 'Sara Ben Ali'" class="field-input"
            [attr.aria-invalid]="invalid('name')" />
          @if (invalid('name')) {
            <p class="field-error">{{ serverErrors()['fullName'] || serverErrors()['companyName'] || 'This field is required.' }}</p>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="email" class="field-label">Email</label>
          <input id="email" type="email" formControlName="email" autocomplete="email" placeholder="you@example.com"
            class="field-input" [attr.aria-invalid]="invalid('email')" />
          @if (invalid('email')) {
            <p class="field-error">{{ serverErrors()['email'] || 'Enter a valid email address.' }}</p>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="password" class="field-label">Password</label>
          <input id="password" type="password" formControlName="password" autocomplete="new-password"
            class="field-input" [attr.aria-invalid]="invalid('password')" />
          @if (invalid('password')) {
            <p class="field-error">
              {{ serverErrors()['passwordStrong'] || serverErrors()['password'] ||
                'At least 8 characters, with a lower-case letter, an upper-case letter, a digit and a symbol.' }}
            </p>
          } @else {
            <p class="field-hint">At least 8 characters, with a lower-case letter, an upper-case letter, a digit and a symbol.</p>
          }
        </div>

        @if (error()) {
          <p class="alert-error" role="alert">{{ error() }}</p>
        }

        <button type="submit" class="btn-primary" [disabled]="loading()">
          @if (loading()) {
            <span class="spinner" aria-hidden="true"></span> Creating your account…
          } @else {
            Create account
          }
        </button>
      </form>

      <p class="text-center text-sm text-stone-500">
        Already have an account?
        <a routerLink="/auth/login" class="link text-brand-700">Sign in</a>
      </p>
    </section>
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  // from the route's data: { kind: 'employer' }
  readonly kind = input<'candidate' | 'employer'>('candidate');
  protected readonly isEmployer = computed(() => this.kind() === 'employer');

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', [Validators.required, Validators.pattern(STRONG)]],
  });
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string>>({});

  protected invalid(name: 'name' | 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, email, password } = this.form.getRawValue();
    const register: Observable<unknown> = this.isEmployer()
      ? this.auth.registerEmployer({ email, password, companyName: name })
      : this.auth.registerCandidate({ email, password, fullName: name });

    this.loading.set(true);
    this.error.set(null);
    this.serverErrors.set({});
    // register answers the user, not tokens: log in right after
    register.pipe(switchMap(() => this.auth.login({ email, password }))).subscribe({
      next: () => this.router.navigateByUrl(homeFor(this.auth.role())),
      error: (err) => {
        this.loading.set(false);
        const fields = fieldErrors(err);
        if (Object.keys(fields).length) {
          this.serverErrors.set(fields);
          this.error.set(Object.values(fields).join(' '));
        } else {
          this.error.set(errorMessage(err));
        }
      },
    });
  }
}
