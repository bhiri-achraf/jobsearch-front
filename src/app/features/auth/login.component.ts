import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage } from '../../core/auth/api-error';
import { AuthService, homeFor } from '../../core/auth/auth.service';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../core/auth/demo-account';
import { IconComponent } from '../../shared/icon/icon.component';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <section class="flex flex-col gap-8">
      <div class="flex flex-col gap-2 text-center">
        <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Welcome back</h1>
        <p class="text-sm text-stone-500">Log in to find a job or to hire.</p>
      </div>

      <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-5" novalidate>
        <div class="flex flex-col gap-1.5">
          <label for="email" class="field-label">Email</label>
          <input id="email" type="email" formControlName="email" autocomplete="email" placeholder="you@example.com"
            class="field-input" [attr.aria-invalid]="invalid('email')" />
          @if (invalid('email')) {
            <p class="field-error">Enter a valid email address.</p>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="password" class="field-label">Password</label>
          <input id="password" type="password" formControlName="password" autocomplete="current-password"
            class="field-input" [attr.aria-invalid]="invalid('password')" />
          @if (invalid('password')) {
            <p class="field-error">Enter your password.</p>
          }
        </div>

        @if (error()) {
          <p class="alert-error" role="alert">{{ error() }}</p>
        }

        <button type="submit" class="btn-primary" [disabled]="loading()">
          @if (loading()) {
            <span class="spinner" aria-hidden="true"></span> Signing in…
          } @else {
            Sign in
          }
        </button>
      </form>

      <div class="flex flex-col gap-3 rounded-xl border border-dashed border-stone-300 p-4">
        <p class="text-center text-xs font-medium tracking-wide text-stone-500 uppercase">Try the demo (read-only)</p>
        <div class="grid grid-cols-3 gap-2">
          @for (d of demos; track d.email) {
            <button type="button" class="btn-secondary flex-col gap-1 py-3" [disabled]="loading()" (click)="demo(d.email)">
              <app-icon [name]="d.icon" class="size-5 text-brand-700" /> {{ d.label }}
            </button>
          }
        </div>
      </div>

      <p class="text-center text-sm text-stone-500">
        Sign-up is closed on this demo: pick one of the demo accounts above.
      </p>
    </section>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  // ?returnUrl=/candidate/applications (roleGuard adds it)
  readonly returnUrl = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    // filled with the candidate demo account, so a visitor only clicks "Sign in"
    email: [DEMO_ACCOUNTS[0].email as string, [Validators.required, Validators.email]],
    password: [DEMO_PASSWORD as string, Validators.required],
  });
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly demos = DEMO_ACCOUNTS;

  protected demo(email: string): void {
    this.form.setValue({ email, password: DEMO_PASSWORD });
    this.submit();
  }

  protected invalid(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.returnUrl() || homeFor(this.auth.role())),
      error: (err) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
