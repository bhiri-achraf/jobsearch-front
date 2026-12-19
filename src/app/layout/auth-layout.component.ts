import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { IconComponent, IconName } from '../shared/icon/icon.component';

// Login and both register pages: the form on the left, a short pitch on the right
@Component({
  selector: 'app-auth-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, IconComponent],
  template: `
    <div class="flex min-h-dvh bg-white">
      <main class="flex w-full flex-col gap-10 px-6 py-10 lg:w-1/2">
        <div class="flex flex-1 flex-col items-center justify-center">
          <div class="flex w-full max-w-sm flex-col gap-8">
            <a routerLink="/jobs" class="flex flex-row items-center justify-center gap-2.5">
              <span class="flex size-9 items-center justify-center rounded-lg bg-brand-600 text-white">
                <app-icon name="briefcase" class="size-5" />
              </span>
              <span class="text-base font-medium text-stone-900">Jobsearch</span>
            </a>
            <router-outlet />
          </div>
        </div>
        <p class="text-center text-xs text-stone-400">© {{ year }} Jobsearch</p>
      </main>

      <!-- decoration only, hidden on small screens -->
      <aside class="relative hidden w-1/2 overflow-hidden border-l border-stone-100 bg-stone-50 lg:block">
        <div class="relative flex h-full flex-col justify-center gap-10 px-12 py-20">
          <div class="flex max-w-md flex-col gap-5">
            <span class="w-fit rounded-full border border-stone-200 bg-white px-3 py-1 text-xs text-stone-600"
              >Hiring, simplified</span
            >
            <h2 class="text-4xl font-semibold tracking-tight text-stone-900">
              The right job. The right people.
            </h2>
          </div>
          <ul class="grid max-w-md grid-cols-2 gap-3">
            @for (f of features; track f.label) {
              <li class="card flex flex-col gap-3 p-4">
                <span class="flex size-9 items-center justify-center rounded-lg" [class]="f.tint">
                  <app-icon [name]="f.icon" class="size-5" />
                </span>
                <span class="text-sm font-medium text-stone-900">{{ f.label }}</span>
                <span class="text-xs text-stone-500">{{ f.text }}</span>
              </li>
            }
          </ul>
        </div>
      </aside>
    </div>
  `,
})
export class AuthLayoutComponent {
  protected readonly year = new Date().getFullYear();
  protected readonly features: { icon: IconName; label: string; text: string; tint: string }[] = [
    { icon: 'search', label: 'Find jobs', text: 'Filter by skills, salary, remote.', tint: 'bg-teal-50 text-teal-600' },
    { icon: 'file', label: 'One-click apply', text: 'Your CV and a cover letter.', tint: 'bg-sky-50 text-sky-600' },
    { icon: 'sparkles', label: 'AI ranking', text: 'Recruiters see the best match first.', tint: 'bg-amber-50 text-amber-600' },
    { icon: 'building', label: 'For companies', text: 'Post jobs, review, hire.', tint: 'bg-emerald-50 text-emerald-600' },
  ];
}
