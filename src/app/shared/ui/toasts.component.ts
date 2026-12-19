import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { IconComponent } from '../icon/icon.component';
import { errorMessage } from '../../core/auth/api-error';

export interface Toast {
  id: number;
  text: string;
  kind: 'success' | 'error';
}

// short messages at the bottom of the screen: "Link copied", "Name already taken"...
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  success(text: string): void {
    this.show(text, 'success');
  }

  // takes the HttpErrorResponse as it is, and shows the backend's "detail"
  error(error: unknown): void {
    this.show(typeof error === 'string' ? error : errorMessage(error), 'error');
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private show(text: string, kind: Toast['kind']): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, text, kind }]);
    setTimeout(() => this.dismiss(id), 4000);
  }
}

@Component({
  selector: 'app-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2"
      aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="pointer-events-auto flex flex-row items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm shadow-lg motion-safe:animate-pop"
          [class]="toast.kind === 'error' ? 'bg-red-600 text-white' : 'bg-ink text-white'" role="status">
          <app-icon [name]="toast.kind === 'error' ? 'alert' : 'check'" class="size-4" />
          {{ toast.text }}
          <button type="button" class="ml-1 cursor-pointer opacity-70 hover:opacity-100" aria-label="Dismiss"
            (click)="toasts.dismiss(toast.id)">
            <app-icon name="x" class="size-3.5" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastsComponent {
  protected readonly toasts = inject(ToastService);
}
