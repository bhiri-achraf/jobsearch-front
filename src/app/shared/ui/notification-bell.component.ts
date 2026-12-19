import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { interval, startWith, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MeApi } from '../../core/api/api.service';
import { AppNotification } from '../../core/api/models';
import { IconComponent } from '../icon/icon.component';
import { timeAgo } from '../format';

// The bell in the top bar: unread count (polled every 30 s), the last notifications in a dropdown
@Component({
  selector: 'app-notification-bell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  host: { '(document:click)': 'outside($event)' },
  template: `
    <div class="relative" data-bell>
      <button type="button" class="icon-btn relative" [attr.aria-expanded]="open()"
        [attr.aria-label]="unread() ? unread() + ' unread notifications' : 'Notifications'" (click)="toggle()">
        <app-icon name="bell" class="size-5" />
        @if (unread() > 0) {
          <span class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {{ unread() > 9 ? '9+' : unread() }}
          </span>
        }
      </button>
      @if (open()) {
        <div class="dropdown flex w-80 flex-col p-1.5">
          <div class="flex flex-row items-center justify-between px-3 py-2">
            <span class="text-sm font-semibold text-stone-900">Notifications</span>
            @if (unread() > 0) {
              <button type="button" class="text-xs font-medium text-brand-700 hover:underline" (click)="readAll()">Mark all read</button>
            }
          </div>
          <ul class="flex max-h-96 flex-col overflow-y-auto">
            @for (n of items(); track n.id) {
              <li>
                <button type="button" class="menu-item w-full items-start text-left" (click)="openItem(n)">
                  <span class="mt-1.5 size-2 shrink-0 rounded-full" [class]="n.read ? 'bg-transparent' : 'bg-brand-600'"></span>
                  <span class="flex min-w-0 flex-col">
                    <span class="text-sm" [class]="n.read ? 'text-stone-600' : 'font-medium text-stone-900'">{{ n.title }}</span>
                    <span class="text-[11px] text-stone-400">{{ ago(n.createdAt) }}</span>
                  </span>
                </button>
              </li>
            } @empty {
              <li class="px-3 py-6 text-center text-sm text-stone-500">Nothing yet.</li>
            }
          </ul>
          <a routerLink="/notifications" class="menu-item justify-center text-sm text-brand-700" (click)="open.set(false)">See all</a>
        </div>
      }
    </div>
  `,
})
export class NotificationBellComponent {
  private readonly api = inject(MeApi);
  private readonly router = inject(Router);

  protected readonly open = signal(false);
  protected readonly unread = signal(0);
  protected readonly items = signal<AppNotification[]>([]);
  protected readonly ago = timeAgo;

  constructor() {
    interval(30_000)
      .pipe(startWith(0), switchMap(() => this.api.unreadCount()), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe({ next: (r) => this.unread.set(r.count), error: () => {} });
  }

  protected toggle(): void {
    this.open.set(!this.open());
    if (this.open()) {
      this.api.notifications(0, 8).subscribe({ next: (p) => this.items.set(p.items), error: () => {} });
    }
  }

  protected openItem(n: AppNotification): void {
    this.open.set(false);
    if (!n.read) {
      this.api.markRead(n.id).subscribe({ error: () => {} });   // a demo account gets 403: fine, it just stays unread
      this.unread.update((c) => Math.max(0, c - 1));
    }
    if (n.link) this.router.navigateByUrl(n.link);
  }

  protected readAll(): void {
    this.api.markAllRead().subscribe({
      next: () => {
        this.unread.set(0);
        this.items.update((list) => list.map((n) => ({ ...n, read: true })));
      },
      error: () => {},
    });
  }

  protected outside(event: Event): void {
    if (!(event.target as HTMLElement).closest('[data-bell]')) this.open.set(false);
  }
}
