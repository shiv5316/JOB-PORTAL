import { ChangeDetectionStrategy, Component, EventEmitter, Output, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { SignalRService } from '@app/core/services/signalr.service';
import { TimeAgoPipe } from '@app/shared/pipes/time-ago.pipe';
import { EmptyStateComponent } from '@app/shared/components/empty-state/empty-state.component';
import type { Notification } from '@app/core/models';

@Component({
  selector: 'app-notification-drawer',
  standalone: true,
  imports: [MatIconModule, MatButtonModule, TimeAgoPipe, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <!-- Overlay backdrop -->
      <div class="fixed inset-0 bg-black/30 z-40" (click)="close.emit()"></div>
      <!-- Drawer panel -->
      <div class="fixed right-0 top-0 h-full w-80 bg-[var(--color-surface)] shadow-xl z-50 flex flex-col">
        <div class="flex items-center justify-between p-4 border-b border-[var(--color-border)]">
          <h2 class="font-semibold text-[var(--color-text-primary)]">Notifications</h2>
          <div class="flex gap-1">
            <button mat-button (click)="markAllRead()">Mark all read</button>
            <button mat-icon-button (click)="close.emit()" aria-label="Close notifications">
              <mat-icon>close</mat-icon>
            </button>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto">
          @if (notifications().length === 0) {
            <app-empty-state title="All caught up" message="No new notifications." />
          } @else {
            @for (n of notifications(); track n.id) {
              <div class="p-4 border-b border-[var(--color-border)] flex gap-3 cursor-pointer hover:bg-[var(--color-surface-raised)]"
                   [class.bg-blue-50]="!n.isRead"
                   (click)="onNotificationClick(n)">
                <mat-icon class="text-[var(--color-accent)] flex-shrink-0">notifications</mat-icon>
                <div class="flex-1 min-w-0">
                  <p class="text-sm text-[var(--color-text-primary)]">{{ n.message }}</p>
                  <p class="text-xs text-[var(--color-text-muted)] mt-1">{{ n.receivedAt | timeAgo }}</p>
                </div>
              </div>
            }
          }
        </div>
      </div>
    }
  `,
})
export class NotificationDrawerComponent {
  open = input<boolean>(false);
  @Output() close = new EventEmitter<void>();

  private readonly signalR = inject(SignalRService);
  private readonly router = inject(Router);

  notifications = this.signalR.notifications;

  markAllRead(): void {
    this.signalR.markAllRead();
  }

  onNotificationClick(n: Notification): void {
    if (n.targetUrl) this.router.navigateByUrl(n.targetUrl);
    this.close.emit();
  }
}
