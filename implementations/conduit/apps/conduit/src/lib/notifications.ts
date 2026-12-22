import type { NotificationPage } from 'notifications';

/** How many notifications a page lists. */
export const NOTIFICATIONS_PAGE_SIZE = 20;

export interface NotificationsPageData extends NotificationPage {
  page: number;
  pages: number;
}

export function notificationsHref(page: number): string {
  return page > 1 ? `/notifications?page=${page}` : '/notifications';
}
