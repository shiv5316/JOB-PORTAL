import { Injectable, signal } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
} from '@microsoft/signalr';
import { environment } from '../../../environments/environment';
import type { Notification } from '@app/core/models';

@Injectable({ providedIn: 'root' })
export class SignalRService {
  readonly notifications = signal<Notification[]>([]);
  readonly unreadCount = signal<number>(0);

  private connection: HubConnection | null = null;
  private currentToken = '';

  async connect(token: string): Promise<void> {
    this.currentToken = token;
    this.connection = this.buildConnection(token);

    this.connection.on('ApplicationStatusChanged', (data: Notification) => {
      this.handleNotification(data);
    });

    this.connection.on('PaymentCompleted', (data: Notification) => {
      this.handleNotification(data);
    });

    this.connection.on('JobStatusChanged', (data: Notification) => {
      this.handleNotification(data);
    });

    this.connection.onclose(() => {
      this.scheduleReconnect(0);
    });

    await this.connection.start();
  }

  async disconnect(): Promise<void> {
    if (this.connection && this.connection.state !== HubConnectionState.Disconnected) {
      await this.connection.stop();
    }
  }

  markAllRead(): void {
    this.notifications.update((items) =>
      items.map((n) => ({ ...n, isRead: true })),
    );
    this.unreadCount.set(0);
  }

  private buildConnection(token: string): HubConnection {
    return new HubConnectionBuilder()
      .withUrl(`${environment.signalrHubUrl}?access_token=${token}`)
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .build();
  }

  private scheduleReconnect(attempt: number): void {
    const delay = Math.min(1000 * Math.pow(2, attempt), 30_000);
    setTimeout(() => {
      if (this.currentToken) {
        this.connect(this.currentToken).catch(() => {
          this.scheduleReconnect(attempt + 1);
        });
      }
    }, delay);
  }

  private handleNotification(data: Notification): void {
    const notification: Notification = {
      ...data,
      receivedAt: data.receivedAt ?? new Date().toISOString(),
      isRead: false,
    };
    this.notifications.update((items) => [notification, ...items]);
    this.unreadCount.update((count) => count + 1);
  }
}
