import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PublicApi } from '../../core/api/api.service';
import { COMPANY_SIZES } from '../../core/api/labels';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { CompanyLogoComponent } from '../../shared/ui/company-logo.component';

// /companies/:slug — the public company page
@Component({
  selector: 'app-company-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, CompanyLogoComponent],
  template: `
    <a routerLink="/jobs" class="mb-6 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900">
      <app-icon name="chevron-left" class="size-4" /> All jobs
    </a>

    @if (company.isLoading()) {
      <div class="card h-64 animate-pulse bg-stone-100/60"></div>
    } @else if (company.error()) {
      <div class="alert-error" role="alert">{{ error() }}</div>
    } @else if (company.hasValue()) {
      @let c = company.value();
      <article class="card overflow-hidden">
        <div class="h-28 bg-linear-to-r from-brand-700 via-brand-600 to-emerald-500"></div>
        <div class="flex flex-col gap-6 px-6 pb-8 sm:px-8">
          <div class="-mt-10 flex flex-row items-end gap-4">
            <app-company-logo [name]="c.name" [url]="c.logoUrl" class="size-20 shadow-md" [size]="80" />
            <h1 class="pb-1 text-2xl font-semibold tracking-tight text-stone-900">{{ c.name }}</h1>
          </div>

          <dl class="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            @if (c.industry) {
              <div class="flex flex-col gap-0.5"><dt class="text-xs text-stone-500">Industry</dt><dd class="font-medium text-stone-900">{{ c.industry }}</dd></div>
            }
            @if (c.sizeRange) {
              <div class="flex flex-col gap-0.5"><dt class="text-xs text-stone-500">Size</dt><dd class="font-medium text-stone-900">{{ sizes[c.sizeRange] }}</dd></div>
            }
            @if (c.address) {
              <div class="flex flex-col gap-0.5"><dt class="text-xs text-stone-500">Address</dt><dd class="font-medium text-stone-900">{{ c.address }}</dd></div>
            }
            @if (c.website) {
              <div class="flex flex-col gap-0.5">
                <dt class="text-xs text-stone-500">Website</dt>
                <dd><a [href]="c.website" target="_blank" rel="noopener noreferrer" class="link text-brand-700">{{ host(c.website) }}</a></dd>
              </div>
            }
          </dl>

          @if (c.about) {
            <section class="flex flex-col gap-2">
              <h2 class="text-base font-semibold text-stone-900">About</h2>
              <p class="text-sm leading-relaxed whitespace-pre-line text-stone-700">{{ c.about }}</p>
            </section>
          }
        </div>
      </article>
    }
  `,
})
export class CompanyPageComponent {
  private readonly api = inject(PublicApi);
  readonly slug = input.required<string>();

  protected readonly sizes = COMPANY_SIZES;
  protected readonly company = rxResource({
    params: () => this.slug(),
    stream: ({ params }) => this.api.company(params),
  });
  protected readonly error = computed(() => errorMessage(this.company.error()));

  protected host(url: string): string {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  }
}
