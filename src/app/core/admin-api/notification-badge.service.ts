import { Injectable, inject, signal } from '@angular/core';
import { AdminNotificationsService, NotificationBadges } from './admin-notifications.service';

@Injectable({ providedIn: 'root' })
export class NotificationBadgeService {
  #api = inject(AdminNotificationsService);

  badges = signal<NotificationBadges>({
    total: 0,
    messages: 0,
    wallet: 0,
    chat: 0,
    delivery: 0,
    bookings: 0,
    promotions: 0,
  });

  refresh(): void {
    this.#api.getBadges().subscribe({
      next: response => {
        if (response.status === false) return;
        this.badges.set(response.value ?? response.data ?? { total: 0 });
      },
      error: () => {},
    });
  }

  unreadTotal = () => this.badges().total ?? 0;
}
