import { addDays, addMonths, format, startOfWeek } from 'date-fns';
import type { Measurement, ScheduledSession } from '../types';

export type MetricKey =
  | 'weightKg'
  | 'bodyFatPct'
  | 'muscleKg'
  | 'waterL'
  | 'proteinKg'
  | 'mineralsKg'
  | 'visceralFat'
  | 'bmi'
  | 'leanMassKg'
  | 'bmrKcal'
  | 'waist'
  | 'hips'
  | 'chest'
  | 'arm'
  | 'thigh';

export type MetricDirection = 'down' | 'up' | 'neutral';

export interface MetricDef {
  key: MetricKey;
  label: string;
  /** Короткая подпись для переключателя графика */
  short: string;
  unit: string;
  digits: number;
  /** В какую сторону значение считается «в сторону цели» */
  direction: MetricDirection;
}

export const MEASUREMENT_METRICS: MetricDef[] = [
  { key: 'weightKg', label: 'Вес', short: 'Вес', unit: 'кг', digits: 1, direction: 'down' },
  { key: 'bodyFatPct', label: 'Процент жира', short: 'Жир', unit: '%', digits: 1, direction: 'down' },
  { key: 'muscleKg', label: 'Мышечная масса', short: 'Мышцы', unit: 'кг', digits: 1, direction: 'up' },
  { key: 'waterL', label: 'Вода', short: 'Вода', unit: 'л', digits: 1, direction: 'neutral' },
  { key: 'proteinKg', label: 'Белок', short: 'Белок', unit: 'кг', digits: 1, direction: 'up' },
  { key: 'mineralsKg', label: 'Минералы', short: 'Минералы', unit: 'кг', digits: 1, direction: 'neutral' },
  {
    key: 'visceralFat',
    label: 'Висцеральный жир',
    short: 'Висцеральный',
    unit: '',
    digits: 0,
    direction: 'down',
  },
  { key: 'bmi', label: 'ИМТ', short: 'ИМТ', unit: '', digits: 1, direction: 'down' },
  {
    key: 'leanMassKg',
    label: 'Безжировая масса',
    short: 'Безжировая',
    unit: 'кг',
    digits: 1,
    direction: 'up',
  },
  { key: 'bmrKcal', label: 'Основной обмен', short: 'BMR', unit: 'ккал', digits: 0, direction: 'neutral' },
  { key: 'waist', label: 'Талия', short: 'Талия', unit: 'см', digits: 1, direction: 'down' },
  { key: 'hips', label: 'Бёдра', short: 'Бёдра', unit: 'см', digits: 1, direction: 'down' },
  { key: 'chest', label: 'Грудь', short: 'Грудь', unit: 'см', digits: 1, direction: 'down' },
  { key: 'arm', label: 'Рука', short: 'Рука', unit: 'см', digits: 1, direction: 'neutral' },
  { key: 'thigh', label: 'Бедро', short: 'Бедро', unit: 'см', digits: 1, direction: 'down' },
];

const METRIC_BY_KEY = new Map<MetricKey, MetricDef>(MEASUREMENT_METRICS.map((m) => [m.key, m]));

export function getMetric(key: MetricKey): MetricDef {
  return METRIC_BY_KEY.get(key) ?? MEASUREMENT_METRICS[0];
}

const CIRCUMFERENCE_KEYS: MetricKey[] = ['waist', 'hips', 'chest', 'arm', 'thigh'];

export function metricValue(measurement: Measurement, key: MetricKey): number | null {
  if (CIRCUMFERENCE_KEYS.includes(key)) {
    const value = measurement.circumferences?.[key as 'waist'];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }
  const value = measurement[key as keyof Measurement];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export type PeriodOption = 1 | 3 | 6 | 'all';

export function periodStartKey(period: PeriodOption, now: Date = new Date()): string | null {
  if (period === 'all') return null;
  return format(addMonths(now, -period), 'yyyy-MM-dd');
}

export interface MetricPoint {
  date: string;
  value: number;
}

/** Точки графика по метрике за период, по возрастанию даты */
export function metricSeries(
  measurements: Measurement[],
  key: MetricKey,
  period: PeriodOption,
  now: Date = new Date(),
): MetricPoint[] {
  const start = periodStartKey(period, now);
  return measurements
    .filter((m) => (start == null ? true : m.date >= start))
    .map((m) => ({ date: m.date, value: metricValue(m, key) }))
    .filter((p): p is MetricPoint => p.value != null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface TrainingStats {
  /** Выполненные тренировки в текущем календарном месяце */
  completedMonth: number;
  /** Всего выполненных тренировок */
  completedTotal: number;
  /** Всего пропущенных тренировок */
  skippedTotal: number;
  /** Недели подряд (включая текущую) хотя бы с одной выполненной тренировкой */
  streakWeeks: number;
}

function weekStartKey(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  return format(startOfWeek(date, { weekStartsOn: 1 }), 'yyyy-MM-dd');
}

export function trainingStats(
  sessions: ScheduledSession[],
  now: Date = new Date(),
): TrainingStats {
  const completed = sessions.filter((s) => s.status === 'completed');
  const monthPrefix = format(now, 'yyyy-MM');
  const weekKeys = new Set(completed.map((s) => weekStartKey(s.date)));

  const currentWeekKey = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
  let cursor = startOfWeek(now, { weekStartsOn: 1 });
  // Если на текущей неделе ещё нет выполненных тренировок, серия считается с прошлой недели.
  if (!weekKeys.has(currentWeekKey)) cursor = addDays(cursor, -7);

  let streakWeeks = 0;
  while (weekKeys.has(format(cursor, 'yyyy-MM-dd'))) {
    streakWeeks += 1;
    cursor = addDays(cursor, -7);
  }

  return {
    completedMonth: completed.filter((s) => s.date.startsWith(monthPrefix)).length,
    completedTotal: completed.length,
    skippedTotal: sessions.filter((s) => s.status === 'skipped').length,
    streakWeeks,
  };
}

/**
 * Прогноз достижения цели по среднему темпу снижения веса за последние 4 недели.
 * Возвращает количество недель или null, если темпа/данных недостаточно.
 */
export function goalForecastWeeks(
  measurements: Measurement[],
  goalKg: number | undefined,
  now: Date = new Date(),
): number | null {
  if (goalKg == null) return null;
  const windowStart = addDays(now, -28);
  const recent = [...measurements]
    .filter((m) => m.weightKg != null && new Date(`${m.date}T00:00:00`) >= windowStart)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (recent.length < 2) return null;

  const first = recent[0];
  const last = recent[recent.length - 1];
  const days =
    (new Date(`${last.date}T00:00:00`).getTime() - new Date(`${first.date}T00:00:00`).getTime()) /
    (24 * 60 * 60 * 1000);
  if (days <= 0 || first.weightKg == null || last.weightKg == null) return null;

  const ratePerWeek = ((first.weightKg - last.weightKg) / days) * 7;
  if (ratePerWeek <= 0.05) return null;
  const remaining = last.weightKg - goalKg;
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / ratePerWeek);
}
