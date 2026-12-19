import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { IconComponent, IconName } from '../shared/icon/icon.component';
import { initials } from '../shared/format';
import { NotificationBellComponent } from '../shared/ui/notification-bell.component';

interface NavItem {
  label: string;
  path: string;
  icon: IconName;
}

// Every page except login/register: a top bar with the links of the user's role
@Component({
  selector: 'app-shell-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, NotificationBellComponent],
  host: { '(document:click)': 'closeMenus($event)' },
  template: `
    <div class="flex min-h-dvh flex-col bg-stone-50">
      <a href="#main"
        class="sr-only z-50 rounded-lg bg-white px-4 py-2 text-sm font-medium shadow focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >Skip to content</a>

      @if (auth.readOnly()) {
        <div class="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900">
          Demo account: look around freely, changes are turned off.
        </div>
      }
      <header class="sticky top-0 z-30 border-b border-stone-200 bg-white/85 backdrop-blur">
        <div class="mx-auto flex h-16 max-w-6xl flex-row items-center gap-2 px-4 sm:px-6">
          <a routerLink="/jobs" class="mr-4 flex flex-row items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:outline-none">
            <span class="flex size-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <app-icon name="briefcase" class="size-5" />
            </span>
            <span class="text-base font-semibold text-stone-900">Jobsearch</span>
          </a>

          <nav class="hidden flex-row items-center gap-1 md:flex" aria-label="Main">
            @for (item of nav(); track item.path) {
              <a [routerLink]="item.path" routerLinkActive="is-active" class="nav-link w-auto">
                <app-icon [name]="item.icon" class="size-4" /> {{ item.label }}
              </a>
            }
          </nav>

          <div class="ml-auto flex flex-row items-center gap-2">
            @if (auth.loggedIn()) {
              <app-notification-bell />
              <div class="relative" data-menu>
                <button type="button" class="flex cursor-pointer flex-row items-center gap-2 rounded-full p-1 pr-2 hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:outline-none"
                  [attr.aria-expanded]="userMenu()" aria-label="Account menu" (click)="userMenu.set(!userMenu())">
                  <span class="flex size-8 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">{{ avatar() }}</span>
                  <app-icon name="chevron-down" class="size-4 text-stone-400" />
                </button>
                @if (userMenu()) {
                  <div class="dropdown flex w-64 flex-col gap-1 p-1.5">
                    <div class="flex flex-col px-3 py-2">
                      <span class="truncate text-sm font-medium text-stone-900">{{ auth.user()?.email }}</span>
                      <span class="text-xs text-stone-500">{{ roleLabel() }}</span>
                    </div>
                    <div class="border-t border-stone-100"></div>
                    <!-- the role's links again, for small screens -->
                    @for (item of nav(); track item.path) {
                      <a [routerLink]="item.path" class="menu-item md:hidden" (click)="userMenu.set(false)">
                        <app-icon [name]="item.icon" class="size-4" /> {{ item.label }}
                      </a>
                    }
                    <button type="button" class="menu-item" (click)="logout()">
                      <app-icon name="log-out" class="size-4" /> Log out
                    </button>
                  </div>
                }
              </div>
            } @else {
              <a routerLink="/auth/login" class="btn-ghost">Sign in</a>
              <a routerLink="/auth/register/employer" class="btn-secondary hidden sm:inline-flex">For employers</a>
              <a routerLink="/auth/register/candidate" class="btn-dark">Sign up</a>
            }
          </div>
        </div>
      </header>

      <main id="main" class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <router-outlet />
      </main>

      <footer class="border-t border-stone-200 bg-white">
        <div class="mx-auto flex max-w-6xl flex-row items-center justify-between px-4 py-5 text-xs text-stone-400 sm:px-6">
          <span>© {{ year }} Jobsearch</span>
          <a routerLink="/jobs" class="hover:text-stone-600">Browse jobs</a>
        </div>
      </footer>
    </div>
  `,
})
export class ShellLayoutComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly year = new Date().getFullYear();
  protected readonly userMenu = signal(false);

  protected readonly nav = computed<NavItem[]>(() => {
    const jobs: NavItem = { label: 'Find jobs', path: '/jobs', icon: 'search' };
    switch (this.auth.role()) {
      case 'CANDIDATE':
        return [
          jobs,
          { label: 'Applications', path: '/candidate/applications', icon: 'file-text' },
          { label: 'Interviews', path: '/candidate/interviews', icon: 'video' },
          { label: 'Saved', path: '/candidate/saved', icon: 'heart' },
          { label: 'Profile', path: '/candidate/profile', icon: 'user' },
          { label: 'CVs', path: '/candidate/cvs', icon: 'file' },
        ];
      case 'EMPLOYER':
        return [
          { label: 'Dashboard', path: '/employer/dashboard', icon: 'grid' },
          { label: 'Jobs', path: '/employer/jobs', icon: 'briefcase' },
          { label: 'Tests', path: '/employer/assessments', icon: 'layers' },
          { label: 'Interviews', path: '/employer/interviews', icon: 'video' },
          { label: 'Company', path: '/employer/company', icon: 'building' },
        ];
      case 'ADMIN':
        return [
          { label: 'Overview', path: '/admin/overview', icon: 'grid' },
          { label: 'Companies', path: '/admin/companies', icon: 'building' },
          { label: 'Users', path: '/admin/users', icon: 'customers' },
          { label: 'Catalog', path: '/admin/catalog', icon: 'tag' },
          jobs,
        ];
      default:
        return [jobs];
    }
  });

  protected readonly roleLabel = computed(() =>
    ({ CANDIDATE: 'Candidate', EMPLOYER: 'Employer', ADMIN: 'Admin' })[this.auth.role() ?? 'CANDIDATE'],
  );
  protected readonly avatar = computed(() => initials(this.auth.user()?.email ?? this.roleLabel()));

  constructor() {
    if (this.auth.loggedIn() && !this.auth.user()) {
      this.auth.me().subscribe({ error: () => {} });
    }
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.userMenu.set(false));
  }

  protected closeMenus(event: Event): void {
    if (!(event.target as HTMLElement).closest('[data-menu]')) {
      this.userMenu.set(false);
    }
  }

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/auth/login');
  }
}
