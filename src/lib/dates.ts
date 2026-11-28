import {
  addDays,
  addMonths,
  endOfMonth,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ru } from 'date-fns/locale';

export const toKey = (d: Date): string => format(d, 'yyyy-MM-dd');
export const fromKey = (key: string): Date => parseISO(key);
export const todayKey = (): string => toKey(new Date());

export const WEEKDAY_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export function weekdayShort(day: number): string {
  return WEEKDAY_SHORT[day - 1] ?? '';
}

export function monthLabel(d: Date): string {
  const s = format(d, 'LLLL yyyy', { locale: ru });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function monthShortLabel(d: Date): string {
  return format(d, 'LLL', { locale: ru });
}

/** Дни для сетки месяца, начиная с понедельника, добитые до целых недель */
export function monthGrid(month: Date): Date[] {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const end = endOfMonth(month);
  const days: Date[] = [];
  let cur = start;
  while (cur <= end || days.length % 7 !== 0) {
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return days;
}

export function sameMonth(a: Date, b: Date): boolean {
  return isSameMonth(a, b);
}

export function addMonth(d: Date, n: number): Date {
  return addMonths(d, n);
}

export function formatDateRu(key: string, withWeekday = false): string {
  const d = fromKey(key);
  return format(d, withWeekday ? 'd MMMM, EEEE' : 'd MMMM yyyy', { locale: ru });
}

export function formatDayMonth(key: string): string {
  return format(fromKey(key), 'd MMM', { locale: ru });
}

export function isTodayKey(key: string): boolean {
  return key === todayKey();
}

export function addDaysKey(key: string, n: number): string {
  return toKey(addDays(fromKey(key), n));
}

/** Ближайшая дата с выбранным днём недели (1..7), начиная с startDate включительно */
export function nextWeekday(startKey: string, weekday: number): string {
  const start = fromKey(startKey);
  const current = start.getDay() === 0 ? 7 : start.getDay();
  const diff = (weekday - current + 7) % 7;
  return toKey(addDays(start, diff));
}

export function isoNow(): string {
  return new Date().toISOString();
}
