import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

// "Page 2 of 5" with previous / next. page is 0-based, like the backend.
@Component({
  selector: 'app-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (totalPages() > 1) {
      <nav class="flex flex-row items-center justify-between gap-3 text-sm text-stone-500" aria-label="Pagination">
        <span>{{ totalItems() }} result{{ totalItems() === 1 ? '' : 's' }} · page {{ page() + 1 }} of {{ totalPages() }}</span>
        <div class="flex flex-row gap-2">
          <button type="button" class="btn-secondary" [disabled]="page() === 0" (click)="pageChange.emit(page() - 1)">
            <app-icon name="chevron-left" class="size-4" /> Previous
          </button>
          <button type="button" class="btn-secondary" [disabled]="page() + 1 >= totalPages()" (click)="pageChange.emit(page() + 1)">
            Next <app-icon name="chevron-right" class="size-4" />
          </button>
        </div>
      </nav>
    }
  `,
})
export class PagerComponent {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly totalItems = input(0);
  readonly pageChange = output<number>();
}
