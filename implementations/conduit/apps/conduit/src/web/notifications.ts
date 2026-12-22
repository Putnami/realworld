import type { NotificationPage } from '../notifications';

export const NOTIFICATIONS_PAGE_SIZE = 20;

export interface NotificationsPageData extends NotificationPage {
  page: number;
}

/** The URL of a page of the notifications. */
export function notificationsHref(page: number): string {
  return page > 1 ? `/notifications?page=${page}` : '/notifications';
}
