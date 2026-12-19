import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { MeApi } from '../../core/api/api.service';
import { AppNotification, NotificationType } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent, IconName } from '../../shared/icon/icon.component';
import { timeAgo } from '../../shared/format';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PagerComponent } from '../../shared/ui/pager.component';
import { ToastService } from '../../shared/ui/toasts.component';

const ICON: Record<NotificationType, IconName> = {
  APPLICATION_RECEIVED: 'file-text',
  APPLICATION_STATUS_CHANGED: 'activity',
  ASSESSMENT_ASSIGNED: 'layers',
  ASSESSMENT_SUBMITTED: 'layers',
  INTERVIEW_SCHEDULED: 'video',
  INTERVIEW_CANCELLED: 'x',
};

// /notifications — every notification, newest first
@Component({
  selector: 'app-notifications',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, EmptyStateComponent, PagerComponent],
  template: `
    <div class="mx-auto flex max-w-3xl flex-col gap-6">
      <header class="flex flex-row items-end justify-between gap-4">
        <h1 class="text-2xl font-semibold tracking-tight text-stone-900">Notifications</h1>
        <button type="button" class="btn-secondary" (click)="readAll()"><app-icon name="check" class="size-4" /> Mark all read</button>
      </header>
      @if (list.isLoading() && !list.hasValue()) {
        <div class="card h-40 animate-pulse bg-stone-100/60"></div>
      } @else if (list.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (list.hasValue() && list.value().items.length === 0) {
        <app-empty-state icon="bell" title="No notifications" text="Status changes, tests and interviews show up here." />
      } @else if (list.hasValue()) {
        <ul class="card divide-y divide-stone-100 overflow-hidden">
          @for (n of list.value().items; track n.id) {
            <li>
              <button type="button" class="flex w-full cursor-pointer flex-row items-start gap-3 px-5 py-4 text-left hover:bg-stone-50" (click)="open(n)">
                <span class="flex size-9 shrink-0 items-center justify-center rounded-full" [class]="n.read ? 'bg-stone-100 text-stone-500' : 'bg-brand-100 text-brand-800'">
                  <app-icon [name]="icon[n.type]" class="size-4" />
                </span>
                <span class="flex min-w-0 flex-1 flex-col">
                  <span class="text-sm" [class]="n.read ? 'text-stone-600' : 'font-medium text-stone-900'">{{ n.title }}</span>
                  <span class="text-xs text-stone-400">{{ ago(n.createdAt) }}</span>
                </span>
                @if (!n.read) { <span class="mt-2 size-2 rounded-full bg-brand-600" aria-label="Unread"></span> }
              </button>
            </li>
          }
        </ul>
        <app-pager [page]="list.value().page" [totalPages]="list.value().totalPages" [totalItems]="list.value().totalItems" (pageChange)="page.set($event)" />
      }
    </div>
  `,
})
export class NotificationsComponent {
  private readonly api = inject(MeApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  protected readonly icon = ICON;
  protected readonly ago = timeAgo;
  protected readonly page = signal(0);
  protected readonly list = rxResource({ params: () => this.page(), stream: ({ params }) => this.api.notifications(params) });
  protected readonly error = computed(() => errorMessage(this.list.error()));

  protected open(n: AppNotification): void {
    if (!n.read) this.api.markRead(n.id).subscribe({ error: () => {} });
    if (n.link) this.router.navigateByUrl(n.link);
  }

  protected readAll(): void {
    this.api.markAllRead().subscribe({ next: () => this.list.reload(), error: (err) => this.toasts.error(err) });
  }
}
