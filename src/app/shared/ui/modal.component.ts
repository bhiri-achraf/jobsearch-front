import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

// A centred dialog: <app-modal title="Rename" (closed)="...">content</app-modal>
@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px] motion-safe:animate-fade"
      (click)="closed.emit()">
      <section class="card flex max-h-[90dvh] w-full flex-col overflow-hidden shadow-xl motion-safe:animate-pop"
        [class]="wide() ? 'max-w-xl' : 'max-w-md'" role="dialog" aria-modal="true" [attr.aria-label]="title()"
        (click)="$event.stopPropagation()">
        <header class="flex flex-row items-center justify-between border-b border-stone-100 px-5 py-4">
          <h2 class="text-base font-semibold text-stone-900">{{ title() }}</h2>
          <button type="button" class="icon-btn size-8" aria-label="Close" (click)="closed.emit()">
            <app-icon name="x" class="size-4" />
          </button>
        </header>
        <div class="flex flex-col gap-4 overflow-y-auto px-5 py-5">
          <ng-content />
        </div>
      </section>
    </div>
  `,
})
export class ModalComponent {
  readonly title = input.required<string>();
  readonly wide = input(false);
  readonly closed = output<void>();
}
