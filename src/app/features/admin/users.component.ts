import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AdminApi } from '../../core/api/api.service';
import { AdminUser } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { timeAgo } from '../../shared/format';
import { PagerComponent } from '../../shared/ui/pager.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /admin/users — find an account, block or unblock it
@Component({
  selector: 'app-admin-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, PagerComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Users</h1>
          <p class="text-sm text-stone-500">A blocked user can't log in; a session already open ends within 15 minutes.</p>
        </div>
        <div class="flex flex-row gap-2">
          <input type="search" class="field-input w-56" placeholder="Search an email" aria-label="Search" [ngModel]="q()" (ngModelChange)="q.set($event); page.set(0)" />
          <select class="filter-select" aria-label="Role" [ngModel]="role()" (ngModelChange)="role.set($event); page.set(0)">
            <option value="">All roles</option>
            <option value="CANDIDATE">Candidates</option>
            <option value="EMPLOYER">Employers</option>
            <option value="ADMIN">Admins</option>
          </select>
        </div>
      </header>
      @if (list.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (list.hasValue()) {
        <div class="card overflow-x-auto">
          <table class="data-table">
            <thead><tr><th>Email</th><th>Role</th><th>Joined</th><th>Last login</th><th>Status</th><th class="sr-only">Actions</th></tr></thead>
            <tbody>
              @for (u of list.value().items; track u.id) {
                <tr>
                  <td class="font-medium text-stone-900">{{ u.email }} @if (u.demo) { <span class="badge badge-stone">demo</span> }</td>
                  <td class="text-sm">{{ u.role.toLowerCase() }}</td>
                  <td class="text-sm">{{ ago(u.createdAt) }}</td>
                  <td class="text-sm">{{ u.lastLoginAt ? ago(u.lastLoginAt) : 'never' }}</td>
                  <td><span class="badge" [class]="u.active ? 'badge-green' : 'badge-red'">{{ u.active ? 'Active' : 'Blocked' }}</span></td>
                  <td class="text-right">
                    @if (u.role !== 'ADMIN') {
                      <button type="button" [class]="u.active ? 'btn-ghost text-red-700' : 'btn-secondary'" (click)="toggle(u)">{{ u.active ? 'Block' : 'Unblock' }}</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="py-8 text-center text-stone-500">No user.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [page]="list.value().page" [totalPages]="list.value().totalPages" [totalItems]="list.value().totalItems" (pageChange)="page.set($event)" />
      }
    </div>
  `,
})
export class AdminUsersComponent {
  private readonly api = inject(AdminApi);
  private readonly toasts = inject(ToastService);

  protected readonly ago = timeAgo;
  protected readonly q = signal('');
  protected readonly role = signal('');
  protected readonly page = signal(0);
  protected readonly list = rxResource({
    params: () => ({ q: this.q(), role: this.role(), page: this.page() }),
    stream: ({ params }) => this.api.users(params.q, params.role, params.page),
  });
  protected readonly error = computed(() => errorMessage(this.list.error()));

  protected toggle(u: AdminUser): void {
    if (u.active && !confirm(`Block ${u.email}? They can't log in until you unblock them.`)) return;
    this.api.setBlocked(u.id, u.active).subscribe({
      next: () => {
        this.toasts.success(u.active ? `${u.email} is blocked` : `${u.email} is unblocked`);
        this.list.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }
}
