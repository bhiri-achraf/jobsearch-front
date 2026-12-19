import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AdminApi } from '../../core/api/api.service';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent, IconName } from '../../shared/icon/icon.component';

// /admin/overview — platform numbers
@Component({
  selector: 'app-admin-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="flex flex-col gap-6">
      <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Platform</h1>
      @if (stats.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (stats.value(); as s) {
        @if (s.companiesToVerify > 0) {
          <a routerLink="/admin/companies" class="alert-info flex flex-row items-center gap-2">
            <app-icon name="badge-check" class="size-4" /> {{ s.companiesToVerify }} compan{{ s.companiesToVerify === 1 ? 'y waits' : 'ies wait' }} for verification
          </a>
        }
        <div class="grid grid-cols-2 gap-4 lg:grid-cols-3">
          @for (k of kpis(); track k.label) {
            <div class="card flex flex-col gap-1 p-5">
              <span class="flex flex-row items-center gap-2 text-xs font-medium text-stone-500"><app-icon [name]="k.icon" class="size-4" /> {{ k.label }}</span>
              <span class="text-2xl font-semibold text-stone-900">{{ k.value }}</span>
            </div>
          }
        </div>
      } @else {
        <div class="card h-40 animate-pulse bg-stone-100/60"></div>
      }
    </div>
  `,
})
export class AdminOverviewComponent {
  private readonly api = inject(AdminApi);
  protected readonly stats = rxResource({ stream: () => this.api.stats() });
  protected readonly error = computed(() => errorMessage(this.stats.error()));
  protected readonly kpis = computed(() => {
    const s = this.stats.value();
    if (!s) return [];
    const list: { label: string; value: number; icon: IconName }[] = [
      { label: 'Candidates', value: s.candidates, icon: 'user' },
      { label: 'Employers', value: s.employers, icon: 'customers' },
      { label: 'Companies', value: s.companies, icon: 'building' },
      { label: 'Published jobs', value: s.publishedJobs, icon: 'briefcase' },
      { label: 'Applications', value: s.applications, icon: 'file-text' },
      { label: 'Interviews', value: s.interviews, icon: 'video' },
    ];
    return list;
  });
}
