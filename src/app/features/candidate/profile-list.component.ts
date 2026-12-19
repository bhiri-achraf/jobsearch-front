import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { CandidateApi } from '../../core/api/api.service';
import { errorMessage, fieldErrors } from '../../core/auth/api-error';
import { IconComponent, IconName } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/ui/modal.component';
import { ToastService } from '../../shared/ui/toasts.component';

export interface ListField {
  key: string;
  label: string;
  type: 'text' | 'date' | 'textarea' | 'url';
  required?: boolean;
  max?: number;
  hint?: string;
}

export interface ListConfig {
  kind: 'experiences' | 'educations' | 'certifications';
  title: string;
  icon: IconName;
  addLabel: string;
  empty: string;
  fields: ListField[];
  // what each row shows
  heading: (item: Row) => string;
  sub: (item: Row) => string;
  dates: (item: Row) => string;
  body?: (item: Row) => string | null;
}

type Row = Record<string, any> & { id: number };

// "2023-02" from "2023-02-15", or "" from null
export function month(date: string | null | undefined): string {
  if (!date) {
    return '';
  }
  const d = new Date(date + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

// Experiences, educations and certifications have the same screen: a list with add / edit / delete.
// This one component draws all three from a ListConfig.
@Component({
  selector: 'app-profile-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent, ModalComponent],
  template: `
    @let c = config();
    <section class="card flex flex-col">
      <header class="flex flex-row items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
        <h2 class="flex flex-row items-center gap-2 text-base font-semibold text-stone-900">
          <app-icon [name]="c.icon" class="size-5 text-brand-600" /> {{ c.title }}
        </h2>
        <button type="button" class="btn-secondary" (click)="openEditor(null)">
          <app-icon name="plus" class="size-4" /> {{ c.addLabel }}
        </button>
      </header>

      @if (items.isLoading() && !items.hasValue()) {
        <div class="h-20 animate-pulse bg-stone-100/60"></div>
      } @else if (items.error()) {
        <p class="alert-error m-5">{{ loadError() }}</p>
      } @else if (rows().length === 0) {
        <p class="px-5 py-6 text-sm text-stone-500">{{ c.empty }}</p>
      } @else {
        <ul class="divide-y divide-stone-100">
          @for (item of rows(); track item.id) {
            <li class="group flex flex-row gap-4 px-5 py-4">
              <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <span class="text-sm font-semibold text-stone-900">{{ c.heading(item) }}</span>
                <span class="text-sm text-stone-600">{{ c.sub(item) }}</span>
                @if (c.dates(item)) {
                  <span class="text-xs text-stone-500">{{ c.dates(item) }}</span>
                }
                @if (c.body && c.body(item)) {
                  <p class="mt-1 text-sm whitespace-pre-line text-stone-600">{{ c.body(item) }}</p>
                }
              </div>
              <div class="flex flex-row items-start gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                <button type="button" class="icon-btn size-8" aria-label="Edit" (click)="openEditor(item)"><app-icon name="pencil" class="size-4" /></button>
                <button type="button" class="icon-btn size-8 hover:text-red-600" aria-label="Delete" (click)="remove(item)"><app-icon name="trash" class="size-4" /></button>
              </div>
            </li>
          }
        </ul>
      }
    </section>

    @if (editing()) {
      <app-modal [title]="(editingId() ? 'Edit ' : 'Add ') + c.addLabel.replace('Add ', '').toLowerCase()" [wide]="true" (closed)="editing.set(false)">
        <form class="grid grid-cols-1 gap-4 sm:grid-cols-2" (ngSubmit)="save()" novalidate>
          @for (f of c.fields; track f.key) {
            <div class="flex flex-col gap-1.5" [class]="f.type === 'textarea' || f.type === 'url' ? 'sm:col-span-2' : ''">
              <label [for]="f.key" class="field-label">
                {{ f.label }} @if (!f.required) { <span class="font-normal text-stone-400">(optional)</span> }
              </label>
              @if (f.type === 'textarea') {
                <textarea [id]="f.key" [name]="f.key" rows="4" class="field-input" [attr.maxlength]="f.max ?? null"
                  [(ngModel)]="draft[f.key]" [attr.aria-invalid]="!!errors()[f.key]"></textarea>
              } @else {
                <input [id]="f.key" [name]="f.key" [type]="f.type" class="field-input" [attr.maxlength]="f.max ?? null"
                  [(ngModel)]="draft[f.key]" [attr.aria-invalid]="!!errors()[f.key]" />
              }
              @if (errors()[f.key]) {
                <p class="field-error">{{ errors()[f.key] }}</p>
              } @else if (f.hint) {
                <p class="field-hint">{{ f.hint }}</p>
              }
            </div>
          }
          @if (formError()) {
            <p class="alert-error sm:col-span-2" role="alert">{{ formError() }}</p>
          }
          <div class="flex flex-row justify-end gap-2 sm:col-span-2">
            <button type="button" class="btn-ghost" (click)="editing.set(false)">Cancel</button>
            <button type="submit" class="btn-dark" [disabled]="busy()">@if (busy()) { <span class="spinner"></span> } Save</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class ProfileListComponent {
  private readonly api = inject(CandidateApi);
  private readonly toasts = inject(ToastService);

  readonly config = input.required<ListConfig>();

  protected readonly items = rxResource({
    params: () => this.config().kind,
    stream: ({ params }) => this.api.list<Row>(params),
  });
  protected readonly loadError = computed(() => errorMessage(this.items.error()));
  // newest first
  protected readonly rows = computed(() =>
    [...(this.items.value() ?? [])].sort((a, b) => String(b[this.dateKey()] ?? '').localeCompare(String(a[this.dateKey()] ?? ''))),
  );
  private readonly dateKey = computed(() => this.config().fields.find((f) => f.type === 'date')?.key ?? 'id');

  protected readonly editing = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected draft: Record<string, string> = {};
  protected readonly busy = signal(false);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly formError = signal<string | null>(null);

  protected openEditor(item: Row | null): void {
    this.draft = {};
    for (const f of this.config().fields) {
      this.draft[f.key] = item?.[f.key] ?? '';
    }
    this.editingId.set(item?.id ?? null);
    this.errors.set({});
    this.formError.set(null);
    this.editing.set(true);
  }

  protected save(): void {
    // the same checks as the backend's @NotBlank, so the user sees them at once
    const errors: Record<string, string> = {};
    const body: Record<string, string | null> = {};
    for (const f of this.config().fields) {
      const value = (this.draft[f.key] ?? '').trim();
      if (f.required && !value) {
        errors[f.key] = 'This field is required.';
      }
      body[f.key] = value || null;
    }
    this.errors.set(errors);
    if (Object.keys(errors).length) {
      return;
    }

    const kind = this.config().kind;
    const id = this.editingId();
    const call = id ? this.api.update(kind, id, body) : this.api.create(kind, body);
    this.busy.set(true);
    this.formError.set(null);
    call.subscribe({
      next: () => {
        this.busy.set(false);
        this.editing.set(false);
        this.toasts.success('Saved');
        this.items.reload();
      },
      error: (err) => {
        this.busy.set(false);
        const fields = fieldErrors(err);
        this.errors.set(fields);
        // errors on the whole object (dates in order) have no input of their own
        const orphan = Object.entries(fields).filter(([k]) => !this.config().fields.some((f) => f.key === k));
        this.formError.set(orphan.length ? orphan.map(([, v]) => v).join(' ') : Object.keys(fields).length ? null : errorMessage(err));
      },
    });
  }

  protected remove(item: Row): void {
    if (!confirm(`Delete "${this.config().heading(item)}"?`)) {
      return;
    }
    this.api.remove(this.config().kind, item.id).subscribe({
      next: () => {
        this.toasts.success('Deleted');
        this.items.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }
}
