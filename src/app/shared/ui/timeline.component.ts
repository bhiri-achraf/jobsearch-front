import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { APPLICATION_STATUSES } from '../../core/api/labels';
import { TimelineItem } from '../../core/api/models';
import { timeAgo } from '../format';

// application_status_history, oldest first, as a vertical line of dots
@Component({
  selector: 'app-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="flex flex-col">
      @for (t of items(); track $index; let last = $last) {
        <li class="relative flex flex-row gap-3 pb-5 last:pb-0">
          @if (!last) { <span class="absolute top-4 left-[5px] h-full w-px bg-stone-200"></span> }
          <span class="relative mt-1.5 size-[11px] shrink-0 rounded-full border-2"
            [class]="last ? 'border-brand-600 bg-brand-600' : 'border-stone-300 bg-white'"></span>
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-medium text-stone-900">{{ statuses[t.toStatus].label }}</span>
            <span class="text-xs text-stone-500" [title]="t.at">{{ ago(t.at) }}</span>
            @if (t.note) { <p class="mt-1 rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-700">{{ t.note }}</p> }
          </div>
        </li>
      }
    </ol>
  `,
})
export class TimelineComponent {
  readonly items = input.required<TimelineItem[]>();
  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly ago = timeAgo;
}
