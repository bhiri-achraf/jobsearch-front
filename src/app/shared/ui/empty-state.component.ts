import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent, IconName } from '../icon/icon.component';

// "Nothing here yet" box; put a button inside it if there is a next step
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span class="flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <app-icon [name]="icon()" class="size-6" />
      </span>
      <h2 class="text-base font-semibold text-stone-900">{{ title() }}</h2>
      @if (text()) {
        <p class="max-w-sm text-sm text-stone-500">{{ text() }}</p>
      }
      <ng-content />
    </div>
  `,
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('search');
  readonly title = input.required<string>();
  readonly text = input<string>();
}
