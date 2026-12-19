import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminApi } from '../../core/api/api.service';
import { AdminCompany } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { formatDate } from '../../shared/format';
import { IconComponent } from '../../shared/icon/icon.component';
import { PagerComponent } from '../../shared/ui/pager.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /admin/companies — verify the companies (the badge candidates see)
@Component({
  selector: 'app-admin-companies',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent, PagerComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Companies</h1>
        <div class="flex flex-row gap-2">
          <input type="search" class="field-input w-56" placeholder="Search a name" aria-label="Search" [ngModel]="q()" (ngModelChange)="q.set($event); page.set(0)" />
          <select class="filter-select" aria-label="Verification" [ngModel]="verified()" (ngModelChange)="verified.set($event); page.set(0)">
            <option value="">All</option>
            <option value="false">To verify</option>
            <option value="true">Verified</option>
          </select>
        </div>
      </header>
      @if (list.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (list.hasValue()) {
        <div class="card overflow-x-auto">
          <table class="data-table">
            <thead><tr><th>Company</th><th>Owner</th><th>Jobs</th><th>Created</th><th>Status</th><th class="sr-only">Actions</th></tr></thead>
            <tbody>
              @for (c of list.value().items; track c.id) {
                <tr>
                  <td>
                    <a [routerLink]="['/companies', c.slug]" class="font-medium text-stone-900 hover:underline">{{ c.name }}</a>
                    <div class="text-xs text-stone-500">{{ c.industry }} @if (c.website) { · {{ c.website }} }</div>
                  </td>
                  <td class="text-sm">{{ c.ownerEmail ?? '–' }}</td>
                  <td>{{ c.jobCount }}</td>
                  <td class="text-sm">{{ date(c.createdAt) }}</td>
                  <td>
                    @if (c.verified) { <span class="badge badge-green"><app-icon name="badge-check" class="size-3" /> Verified</span> }
                    @else { <span class="badge badge-amber">To verify</span> }
                  </td>
                  <td class="text-right">
                    <button type="button" [class]="c.verified ? 'btn-ghost' : 'btn-dark'" (click)="toggle(c)">{{ c.verified ? 'Remove badge' : 'Verify' }}</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="py-8 text-center text-stone-500">No company.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [page]="list.value().page" [totalPages]="list.value().totalPages" [totalItems]="list.value().totalItems" (pageChange)="page.set($event)" />
      }
    </div>
  `,
})
export class AdminCompaniesComponent {
  private readonly api = inject(AdminApi);
  private readonly toasts = inject(ToastService);

  protected readonly date = formatDate;
  protected readonly q = signal('');
  protected readonly verified = signal<'' | 'true' | 'false'>('false');
  protected readonly page = signal(0);
  protected readonly list = rxResource({
    params: () => ({ q: this.q(), verified: this.verified(), page: this.page() }),
    stream: ({ params }) => this.api.companies(params.verified === '' ? null : params.verified === 'true', params.q, params.page),
  });
  protected readonly error = computed(() => errorMessage(this.list.error()));

  protected toggle(c: AdminCompany): void {
    this.api.setVerified(c.id, !c.verified).subscribe({
      next: () => {
        this.toasts.success(c.verified ? `${c.name}: badge removed` : `${c.name} is verified`);
        this.list.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }
}
