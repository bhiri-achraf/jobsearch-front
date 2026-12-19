import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PublicApi } from '../../core/api/api.service';
import { CONTRACT_TYPES, LEVELS, WORK_MODES, entries } from '../../core/api/labels';
import { ContractType, ExperienceLevel, WorkMode } from '../../core/api/models';
import { SavedJobsStore } from '../../core/api/saved-jobs.store';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { JobCardComponent } from '../../shared/ui/job-card.component';
import { PagerComponent } from '../../shared/ui/pager.component';

// /jobs?q=java&workMode=REMOTE&page=1
// The URL is the state: a search can be shared, and Back goes to the previous search.
@Component({
  selector: 'app-job-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent, JobCardComponent, PagerComponent, EmptyStateComponent],
  template: `
    <div class="flex flex-col gap-8">
      <!-- hero + search box -->
      <section class="relative overflow-hidden rounded-2xl bg-linear-to-br from-brand-700 via-brand-600 to-emerald-500 px-6 py-10 text-white sm:px-10">
        <div class="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-white/10 blur-2xl"></div>
        <div class="relative flex max-w-2xl flex-col gap-3">
          <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">Find your next job</h1>
          <p class="text-brand-50/90">Search by title or keyword, then narrow it down.</p>
        </div>
        <form class="relative mt-6 flex max-w-2xl flex-row gap-2 rounded-xl bg-white p-1.5 shadow-lg" (ngSubmit)="search()">
          <label for="q" class="sr-only">Keyword</label>
          <div class="flex flex-1 flex-row items-center gap-2 px-3 text-stone-400">
            <app-icon name="search" class="size-5" />
            <input id="q" name="q" type="search" [(ngModel)]="text" placeholder="Java developer, designer…"
              class="w-full bg-transparent py-2 text-sm text-stone-900 outline-none placeholder:text-stone-400" maxlength="100" />
          </div>
          <button type="submit" class="btn-dark">Search</button>
        </form>
      </section>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_1fr]">
        <!-- filters -->
        <aside class="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
          <div class="flex flex-row items-center justify-between">
            <h2 class="text-sm font-semibold text-stone-900">Filters</h2>
            @if (hasFilters()) {
              <button type="button" class="text-xs font-medium text-brand-700 hover:underline" (click)="clear()">Clear all</button>
            }
          </div>

          <fieldset class="flex flex-col gap-2">
            <legend class="field-label mb-2">Work mode</legend>
            @for (m of modes; track m.key) {
              <label class="flex cursor-pointer flex-row items-center gap-2 text-sm text-stone-700">
                <input type="radio" name="workMode" class="accent-brand-600" [checked]="workMode() === m.key" (change)="set({ workMode: m.key })" />
                {{ m.value }}
              </label>
            }
          </fieldset>

          <div class="flex flex-col gap-1.5">
            <label for="contract" class="field-label">Contract</label>
            <select id="contract" class="filter-select" [ngModel]="contractType() ?? ''" (ngModelChange)="set({ contractType: $event })">
              <option value="">Any</option>
              @for (c of contracts; track c.key) {
                <option [value]="c.key">{{ c.value }}</option>
              }
            </select>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="category" class="field-label">Category</label>
            <select id="category" class="filter-select" [ngModel]="categoryId() ?? ''" (ngModelChange)="set({ categoryId: $event })">
              <option value="">All</option>
              @for (c of (categories.hasValue() ? categories.value() : []); track c.id) {
                <option [value]="c.id">{{ c.name }}</option>
              }
            </select>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="level" class="field-label">Experience</label>
            <select id="level" class="filter-select" [ngModel]="level() ?? ''" (ngModelChange)="set({ level: $event })">
              <option value="">Any</option>
              @for (l of levels; track l.key) {
                <option [value]="l.key">{{ l.value }}</option>
              }
            </select>
          </div>

          <form class="flex flex-col gap-1.5" (ngSubmit)="set({ salaryMin: minSalary() || null })">
            <label for="salary" class="field-label">Minimum salary</label>
            <div class="flex flex-row gap-2">
              <input id="salary" name="salary" type="number" min="0" step="100" class="field-input" [(ngModel)]="minSalary" placeholder="e.g. 2000" />
              <button type="submit" class="btn-secondary">Go</button>
            </div>
          </form>
        </aside>

        <!-- results -->
        <section class="flex flex-col gap-4" aria-live="polite">
          <div class="flex flex-row items-center justify-between gap-3">
            <p class="text-sm text-stone-500">
              @if (jobs.hasValue()) {
                <span class="font-medium text-stone-900">{{ jobs.value().totalItems }}</span> job{{ jobs.value().totalItems === 1 ? '' : 's' }}
                @if (q()) { for “{{ q() }}” }
              }
            </p>
            <label class="flex flex-row items-center gap-2 text-sm text-stone-500">
              Sort
              <select class="filter-select" [ngModel]="sort() ?? 'publishedAt,desc'" (ngModelChange)="set({ sort: $event })">
                <option value="publishedAt,desc">Newest</option>
                <option value="salaryMax,desc">Highest salary</option>
              </select>
            </label>
          </div>

          @if (jobs.isLoading() && !jobs.hasValue()) {
            @for (i of [1, 2, 3]; track i) {
              <div class="card h-32 animate-pulse bg-stone-100/60"></div>
            }
          } @else if (jobs.error()) {
            <p class="alert-error" role="alert">{{ error() }}</p>
          } @else if (jobs.hasValue() && jobs.value().items.length === 0) {
            <app-empty-state title="No jobs match" text="Try fewer filters or another keyword.">
              @if (hasFilters()) {
                <button type="button" class="btn-secondary" (click)="clear()">Clear filters</button>
              }
            </app-empty-state>
          } @else if (jobs.hasValue()) {
            <div class="flex flex-col gap-3" [class.opacity-60]="jobs.isLoading()">
              @for (job of jobs.value().items; track job.id) {
                <app-job-card [job]="job" />
              }
            </div>
            <app-pager [page]="jobs.value().page" [totalPages]="jobs.value().totalPages"
              [totalItems]="jobs.value().totalItems" (pageChange)="set({ page: $event }, false)" />
          }
        </section>
      </div>
    </div>
  `,
})
export class JobSearchComponent {
  private readonly api = inject(PublicApi);
  private readonly router = inject(Router);

  // query params (withComponentInputBinding)
  readonly q = input<string>();
  readonly workMode = input<WorkMode>();
  readonly contractType = input<ContractType>();
  readonly level = input<ExperienceLevel>();
  readonly salaryMin = input<string>();
  readonly categoryId = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  // what is typed, before pressing Search
  protected readonly text = linkedSignal(() => this.q() ?? '');
  protected readonly minSalary = linkedSignal(() => (this.salaryMin() ? Number(this.salaryMin()) : null));

  protected readonly modes = [{ key: undefined, value: 'Any' }, ...entries(WORK_MODES)];
  protected readonly contracts = entries(CONTRACT_TYPES);
  protected readonly levels = entries(LEVELS);
  protected readonly categories = rxResource({ stream: () => this.api.categories() });

  protected readonly jobs = rxResource({
    params: () => ({
      filter: {
        q: this.q(),
        workMode: this.workMode(),
        contractType: this.contractType(),
        level: this.level(),
        categoryId: this.categoryId() ? Number(this.categoryId()) : null,
        salaryMin: this.salaryMin() ? Number(this.salaryMin()) : null,
      },
      page: Number(this.page() ?? 0),
      sort: this.sort() ?? 'publishedAt,desc',
    }),
    stream: ({ params }) => this.api.searchJobs(params.filter, params.page, params.sort),
  });

  protected readonly error = computed(() => errorMessage(this.jobs.error()));
  protected readonly hasFilters = computed(
    () => !!(this.q() || this.workMode() || this.contractType() || this.level() || this.salaryMin() || this.categoryId()),
  );

  constructor() {
    inject(SavedJobsStore).load();
  }

  protected search(): void {
    this.set({ q: this.text().trim() || null });
  }

  // changes some query params; any change but the page goes back to page 1
  protected set(changes: Record<string, unknown>, resetPage = true): void {
    const queryParams: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(changes)) {
      queryParams[key] = value === '' || value === undefined ? null : value;
    }
    if (resetPage) {
      queryParams['page'] = null;
    }
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
    if (!resetPage) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  protected clear(): void {
    this.router.navigate([], { queryParams: {} });
  }
}
