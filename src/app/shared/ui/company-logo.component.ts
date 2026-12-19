import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { initials } from '../format';

// The company's logo, or its initials on a tinted square when it has none (or it fails to load)
@Component({
  selector: 'app-company-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-white' },
  template: `
    @if (url() && !broken()) {
      <img [src]="url()" [alt]="name() + ' logo'" class="size-full object-contain" (error)="broken.set(true)" />
    } @else {
      <span class="flex size-full items-center justify-center bg-brand-50 font-semibold text-brand-700" [style.font-size.px]="fontSize()">
        {{ letters() }}
      </span>
    }
  `,
})
export class CompanyLogoComponent {
  readonly name = input.required<string>();
  readonly url = input<string | null>(null);
  readonly size = input(48); // px, only for the font size of the initials

  protected readonly broken = signal(false);
  protected readonly letters = computed(() => initials(this.name()));
  protected readonly fontSize = computed(() => Math.round(this.size() / 2.8));
}
