import { REMINDER_LAST_KEY } from './constants';
import { toKey } from './dates';
import type { ReminderSettings, ScheduledSession } from '../types';

/** Иконка уведомления должна учитывать base: на GitHub Pages это подпуть. */
const NOTIFICATION_ICON = `${import.meta.env.BASE_URL}icons/icon-192.png`;

export type PermissionState = NotificationPermission | 'unsupported';

export function reminderPermission(): PermissionState {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestReminderPermission(): Promise<PermissionState> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/** Миллисекунды до времени напоминания сегодня (может быть отрицательным). */
export function msUntilReminder(
  reminders: ReminderSettings,
  now: Date = new Date(),
): number {
  const target = new Date(now);
  target.setHours(reminders.hour, reminders.minute, 0, 0);
  return target.getTime() - now.getTime();
}

/**
 * Показывает напоминание о запланированной тренировке, если:
 * напоминания включены, время наступило, сегодня есть план и ещё не напоминали.
 * Если браузер не поддерживает уведомления или доступ запрещён — показывает тост.
 */
export function maybeSendReminder(
  reminders: ReminderSettings | undefined,
  sessions: ScheduledSession[],
  notify: (message: string) => void,
  now: Date = new Date(),
): boolean {
  if (!reminders?.enabled) return false;

  const today = toKey(now);
  try {
    if (localStorage.getItem(REMINDER_LAST_KEY) === today) return false;
  } catch {
    /* localStorage недоступен — продолжаем без защиты от повторов */
  }

  const minutesNow = now.getHours() * 60 + now.getMinutes();
  if (minutesNow < reminders.hour * 60 + reminders.minute) return false;

  const planned = sessions.filter((session) => session.status === 'planned');
  if (planned.length === 0) return false;

  try {
    localStorage.setItem(REMINDER_LAST_KEY, today);
  } catch {
    /* некритично */
  }

  const title = 'Тренировка сегодня';
  const body =
    planned.length === 1
      ? `Запланировано: ${planned[0].title}`
      : `Запланировано занятий: ${planned.length}`;

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: NOTIFICATION_ICON,
        tag: 'workout-reminder',
      });
      return true;
    } catch {
      /* fallback ниже */
    }
  }

  notify(`${title}: ${body}`);
  return true;
}
