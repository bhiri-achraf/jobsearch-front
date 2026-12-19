import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AdminApi, PublicApi } from '../../core/api/api.service';
import { Category } from '../../core/api/models';
import { IconComponent } from '../../shared/icon/icon.component';
import { ToastService } from '../../shared/ui/toasts.component';

// /admin/catalog — job categories, and cleaning duplicate skills ("Spring boot" into "Spring Boot")
@Component({
  selector: 'app-admin-catalog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section class="card flex flex-col gap-4 p-5">
        <h1 class="text-lg font-semibold text-stone-900">Job categories</h1>
        <form class="flex flex-row gap-2" (ngSubmit)="create()">
          <input name="cat" class="field-input flex-1" maxlength="100" placeholder="New category" aria-label="New category" [(ngModel)]="newName" />
          <button type="submit" class="btn-primary w-auto" [disabled]="!newName().trim()"><app-icon name="plus" class="size-4" /> Add</button>
        </form>
        <ul class="flex flex-col divide-y divide-stone-100">
          @for (c of (categories.hasValue() ? categories.value() : []); track c.id) {
            <li class="flex flex-row items-center gap-2 py-2">
              @if (editing() === c.id) {
                <input class="field-input flex-1" maxlength="100" aria-label="Category name" [(ngModel)]="editName" (keydown.enter)="rename(c)" (keydown.escape)="editing.set(null)" />
                <button type="button" class="btn-secondary" (click)="rename(c)">Save</button>
              } @else {
                <span class="flex-1 text-sm text-stone-900">{{ c.name }} <span class="text-xs text-stone-400">/{{ c.slug }}</span></span>
                <button type="button" class="icon-btn" aria-label="Rename" (click)="startEdit(c)"><app-icon name="pencil" class="size-4" /></button>
                <button type="button" class="icon-btn text-red-700" aria-label="Delete" (click)="remove(c)"><app-icon name="trash" class="size-4" /></button>
              }
            </li>
          }
        </ul>
      </section>

      <section class="card flex flex-col gap-4 p-5">
        <h2 class="text-lg font-semibold text-stone-900">Skills</h2>
        <p class="text-sm text-stone-500">Merging moves every candidate and job from the first skill to the second, then deletes the first.</p>
        <div class="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
          <select class="field-input" aria-label="Skill to merge" [(ngModel)]="fromId">
            <option [ngValue]="null">Merge…</option>
            @for (s of (skills.hasValue() ? skills.value() : []); track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
          </select>
          <span class="text-sm text-stone-500">into</span>
          <select class="field-input" aria-label="Skill to keep" [(ngModel)]="intoId">
            <option [ngValue]="null">…</option>
            @for (s of (skills.hasValue() ? skills.value() : []); track s.id) { <option [ngValue]="s.id">{{ s.name }}</option> }
          </select>
          <button type="button" class="btn-dark" [disabled]="!fromId() || !intoId() || fromId() === intoId()" (click)="merge()">Merge</button>
        </div>
        <div class="max-h-[28rem] overflow-y-auto">
          <table class="data-table">
            <thead><tr><th>Skill</th><th>Candidates</th><th>Jobs</th></tr></thead>
            <tbody>
              @for (s of (skills.hasValue() ? skills.value() : []); track s.id) {
                <tr><td class="font-medium text-stone-900">{{ s.name }}</td><td>{{ s.candidates }}</td><td>{{ s.jobs }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class AdminCatalogComponent {
  private readonly api = inject(AdminApi);
  private readonly publicApi = inject(PublicApi);
  private readonly toasts = inject(ToastService);

  protected readonly categories = rxResource({ stream: () => this.publicApi.categories() });
  protected readonly skills = rxResource({ stream: () => this.api.skills() });

  protected readonly newName = signal('');
  protected readonly editing = signal<number | null>(null);
  protected readonly editName = signal('');
  protected readonly fromId = signal<number | null>(null);
  protected readonly intoId = signal<number | null>(null);

  protected create(): void {
    this.api.createCategory(this.newName().trim()).subscribe({
      next: (c) => {
        this.newName.set('');
        this.toasts.success(`Category “${c.name}” added`);
        this.categories.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }

  protected startEdit(c: Category): void {
    this.editing.set(c.id);
    this.editName.set(c.name);
  }

  protected rename(c: Category): void {
    this.api.renameCategory(c.id, this.editName().trim()).subscribe({
      next: () => {
        this.editing.set(null);
        this.categories.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }

  protected remove(c: Category): void {
    if (!confirm(`Delete “${c.name}”? Jobs in it keep existing, without a category.`)) return;
    this.api.deleteCategory(c.id).subscribe({
      next: () => this.categories.reload(),
      error: (err) => this.toasts.error(err),
    });
  }

  protected merge(): void {
    const list = (this.skills.hasValue() ? this.skills.value() : []);
    const from = list.find((s) => s.id === this.fromId());
    const into = list.find((s) => s.id === this.intoId());
    if (!from || !into || !confirm(`Merge “${from.name}” into “${into.name}”? “${from.name}” is deleted.`)) return;
    this.api.mergeSkills(from.id, into.id).subscribe({
      next: () => {
        this.toasts.success(`“${from.name}” merged into “${into.name}”`);
        this.fromId.set(null);
        this.intoId.set(null);
        this.skills.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }
}
