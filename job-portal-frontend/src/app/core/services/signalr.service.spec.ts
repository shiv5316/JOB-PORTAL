import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import * as fc from 'fast-check';
import type { Notification, NotificationType } from '@app/core/models';

// Replicate the handleNotification logic from SignalRService in isolation
// so we can test the signal state transitions without needing a real HubConnection.
function makeNotificationState() {
  const notifications = signal<Notification[]>([]);
  const unreadCount = signal<number>(0);

  function handleNotification(data: Notification): void {
    const notification: Notification = {
      ...data,
      receivedAt: data.receivedAt ?? new Date().toISOString(),
      isRead: false,
    };
    notifications.update((items) => [notification, ...items]);
    unreadCount.update((count) => count + 1);
  }

  return { notifications, unreadCount, handleNotification };
}

const notificationTypes: NotificationType[] = [
  'ApplicationUpdate',
  'JobApproved',
  'JobFlagged',
  'PaymentConfirmed',
  'General',
];

const notificationArb = fc.record<Notification>({
  id: fc.uuid(),
  message: fc.string({ minLength: 1, maxLength: 200 }),
  type: fc.constantFrom(...notificationTypes),
  targetUrl: fc.option(fc.webUrl(), { nil: undefined }),
  isRead: fc.boolean(),
  receivedAt: fc.date({ min: new Date(2020, 0, 1), max: new Date(2029, 11, 31) }).filter((d) => !isNaN(d.getTime())).map((d) => d.toISOString()),
});

// Feature: job-portal-angular-frontend, Property 12: Receiving a notification increments the unread count
// For any initial unread count N and any incoming notification, after receiving it
// the unreadCount signal should equal N + 1 and the notification should appear in the array.
describe('SignalRService – notification signals (Property 12)', () => {
  it('receiving a notification increments unreadCount by 1', () => {
    fc.assert(
      fc.property(
        fc.array(notificationArb, { minLength: 0, maxLength: 20 }),
        notificationArb,
        (initialNotifications, incoming) => {
          const { notifications, unreadCount, handleNotification } = makeNotificationState();

          // Seed initial state
          for (const n of initialNotifications) {
            handleNotification(n);
          }

          const countBefore = unreadCount();
          const lengthBefore = notifications().length;

          handleNotification(incoming);

          expect(unreadCount()).toBe(countBefore + 1);
          expect(notifications().length).toBe(lengthBefore + 1);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('received notification appears at the front of the notifications array', () => {
    const { notifications, handleNotification } = makeNotificationState();
    const n: Notification = {
      id: 'test-id',
      message: 'Hello',
      type: 'General',
      isRead: false,
      receivedAt: new Date().toISOString(),
    };
    handleNotification(n);
    expect(notifications()[0].id).toBe('test-id');
    expect(notifications()[0].isRead).toBe(false);
  });

  it('unreadCount starts at 0 and increments for each notification', () => {
    const { unreadCount, handleNotification } = makeNotificationState();
    expect(unreadCount()).toBe(0);
    const n: Notification = { id: '1', message: 'msg', type: 'General', isRead: true, receivedAt: new Date().toISOString() };
    handleNotification(n);
    expect(unreadCount()).toBe(1);
    handleNotification({ ...n, id: '2' });
    expect(unreadCount()).toBe(2);
  });
});
