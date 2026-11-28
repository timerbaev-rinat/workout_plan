import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart } from '../components/LineChart';
import { MeasurementSheet } from '../components/MeasurementSheet';
import { PlusIcon, TrashIcon } from '../components/icons';
import { Badge, EmptyState, Segmented, Stat } from '../components/ui';
import { db } from '../db/db';
import { formatNumber, formatSigned } from '../lib/calc';
import { formatDayMonth, todayKey } from '../lib/dates';
import {
  getMetric,
  goalForecastWeeks,
  MEASUREMENT_METRICS,
  metricSeries,
  metricValue,
  trainingStats,
  type MetricKey,
  type PeriodOption,
} from '../lib/progress';
import { useAppStore } from '../store/useAppStore';
import type { Measurement } from '../types';

function deltaTone(delta: number | null, direction: 'down' | 'up' | 'neutral'): string {
  if (delta == null || Math.abs(delta) < 0.05) return 'text-muted';
  if (direction === 'neutral') return 'text-muted';
  const good = direction === 'down' ? delta < 0 : delta > 0;
  return good ? 'text-good' : 'text-warn';
}

type PeriodValue = '1' | '3' | '6' | 'all';

const PERIOD_OPTIONS: { value: PeriodValue; label: string }[] = [
  { value: '1', label: '1 мес' },
  { value: '3', label: '3 мес' },
  { value: '6', label: '6 мес' },
  { value: 'all', label: 'Всё' },
];

function toPeriod(value: PeriodValue): PeriodOption {
  return value === 'all' ? 'all' : (Number(value) as 1 | 3 | 6);
}

export function ProgressPage() {
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);
  const profile = useLiveQuery(
    async () => (activeProfileId ? db.profiles.get(activeProfileId) : undefined),
    [activeProfileId],
  );
  const measurements =
    useLiveQuery(
      async () =>
        activeProfileId
          ? db.measurements.where('profileId').equals(activeProfileId).toArray()
          : [],
      [activeProfileId],
    ) ?? [];
  const sessions =
    useLiveQuery(
      async () =>
        activeProfileId ? db.scheduled.where('profileId').equals(activeProfileId).toArray() : [],
      [activeProfileId],
    ) ?? [];

  const [metricKey, setMetricKey] = useState<MetricKey>('weightKg');
  const [period, setPeriod] = useState<PeriodValue>('3');
  const [sheet, setSheet] = useState<{
    open: boolean;
    date?: string;
    measurement?: Measurement;
  }>({ open: false });

  const sorted = useMemo(
    () => [...measurements].sort((a, b) => b.date.localeCompare(a.date)),
    [measurements],
  );
  const latest = sorted[0];
  const previous = sorted[1];
  const goal = profile?.goalWeightKg;
  const startWeight = sorted[sorted.length - 1]?.weightKg;
  const current = latest?.weightKg;

  const metric = getMetric(metricKey);
  const series = useMemo(
    () => metricSeries(measurements, metricKey, toPeriod(period)),
    [measurements, metricKey, period],
  );
  const periodDelta =
    series.length >= 2 ? series[series.length - 1].value - series[0].value : null;
  const previousDelta =
    latest && previous
      ? (() => {
          const a = metricValue(latest, metricKey);
          const b = metricValue(previous, metricKey);
          return a != null && b != null ? a - b : null;
        })()
      : null;

  const stats = useMemo(() => trainingStats(sessions), [sessions]);

  let progressPct: number | null = null;
  if (goal != null && startWeight != null && current != null && startWeight > goal) {
    progressPct = Math.max(0, Math.min(100, ((startWeight - current) / (startWeight - goal)) * 100));
  }
  const forecastWeeks = goalForecastWeeks(measurements, goal);

  const weightDelta =
    latest?.weightKg != null && previous?.weightKg != null
      ? latest.weightKg - previous.weightKg
      : null;
  const fatDelta =
    latest?.bodyFatPct != null && previous?.bodyFatPct != null
      ? latest.bodyFatPct - previous.bodyFatPct
      : null;
  const muscleDelta =
    latest?.muscleKg != null && previous?.muscleKg != null
      ? latest.muscleKg - previous.muscleKg
      : null;

  function openAdd() {
    setSheet({ open: true, date: todayKey() });
  }

  function openEdit(measurement: Measurement) {
    setSheet({ open: true, measurement });
  }

  async function removeMeasurement(measurement: Measurement) {
    if (!window.confirm('Удалить этот замер? Действие нельзя отменить.')) return;
    try {
      await db.measurements.delete(measurement.id);
      notify('Замер удалён');
    } catch (error) {
      console.error('Не удалось удалить замер', error);
      notify('Не удалось удалить замер');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Прогресс</h1>
        <button type="button" className="btn btn-primary px-3 py-2 text-sm" onClick={openAdd}>
          <PlusIcon className="h-4 w-4" /> Замер
        </button>
      </div>

      {!latest && (
        <EmptyState
          title="Замеров пока нет"
          text="Добавьте первый замер с распечатки анализатора состава тела — появится динамика и графики."
          action={
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              <PlusIcon className="h-5 w-5" /> Новый замер
            </button>
          }
        />
      )}

      {latest && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Вес" value={formatNumber(latest.weightKg)} unit="кг" />
            <Stat label="Жир" value={formatNumber(latest.bodyFatPct)} unit="%" />
            <Stat label="Мышцы" value={formatNumber(latest.muscleKg)} unit="кг" />
            <Stat
              label="Висцеральный жир"
              value={formatNumber(latest.visceralFat, 0)}
              tone={
                latest.visceralFat == null
                  ? 'default'
                  : latest.visceralFat > 10
                    ? 'danger'
                    : latest.visceralFat >= 10
                      ? 'warn'
                      : 'good'
              }
            />
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink">Динамика: {metric.label}</p>
              <Badge tone="accent">{metric.unit || 'значение'}</Badge>
            </div>

            <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {MEASUREMENT_METRICS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setMetricKey(item.key)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    metricKey === item.key
                      ? 'border-accent bg-accent text-accent-ink'
                      : 'border-line bg-surface text-muted'
                  }`}
                >
                  {item.short}
                </button>
              ))}
            </div>

            <div className="mt-3">
              <Segmented<PeriodValue>
                value={period}
                onChange={setPeriod}
                options={PERIOD_OPTIONS}
              />
            </div>

            <div className="mt-2">
              <LineChart
                points={series}
                unit={metric.unit}
                digits={metric.digits}
                goalValue={metricKey === 'weightKg' ? goal : undefined}
              />
            </div>

            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
              <span>
                За период:{' '}
                <span className={`font-semibold ${deltaTone(periodDelta, metric.direction)}`}>
                  {formatSigned(periodDelta, metric.digits)} {metric.unit}
                </span>
              </span>
              <span>
                К прошлому замеру:{' '}
                <span className={`font-semibold ${deltaTone(previousDelta, metric.direction)}`}>
                  {formatSigned(previousDelta, metric.digits)} {metric.unit}
                </span>
              </span>
            </div>
          </div>

          <div className="card p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink">Динамика к предыдущему замеру</p>
              <Link to="/more/profile" className="text-xs text-accent">
                история →
              </Link>
            </div>
            {previous ? (
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[11px] text-muted">вес</p>
                  <p className={`text-sm font-semibold ${deltaTone(weightDelta, 'down')}`}>
                    {formatSigned(weightDelta)} кг
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted">жир</p>
                  <p className={`text-sm font-semibold ${deltaTone(fatDelta, 'down')}`}>
                    {formatSigned(fatDelta)} %
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted">мышцы</p>
                  <p className={`text-sm font-semibold ${deltaTone(muscleDelta, 'up')}`}>
                    {formatSigned(muscleDelta)} кг
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted">
                Это стартовый замер — дельта появится после следующего.
              </p>
            )}
          </div>

          {goal != null && (
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-ink">Цель по весу</p>
                <Badge tone="accent">
                  {formatNumber(startWeight)} → {formatNumber(goal)} кг
                </Badge>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${progressPct ?? 0}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted">
                Осталось {formatNumber(current != null && goal != null ? current - goal : null)} кг
                {forecastWeeks != null
                  ? forecastWeeks === 0
                    ? ' · цель достигнута, переходите в режим поддержания'
                    : ` · прогноз по темпу последних 4 недель: ~${forecastWeeks} нед.`
                  : ' · прогноз появится после нескольких замеров'}
              </p>
            </div>
          )}

          <div className="card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink">Тренировки</p>
              <Badge>{stats.streakWeeks > 0 ? `серия ${stats.streakWeeks} нед.` : 'без серии'}</Badge>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-lg font-semibold text-ink">{stats.completedMonth}</p>
                <p className="text-[11px] text-muted">за месяц</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-ink">{stats.streakWeeks}</p>
                <p className="text-[11px] text-muted">нед. подряд</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-ink">{stats.completedTotal}</p>
                <p className="text-[11px] text-muted">всего выполнено</p>
              </div>
            </div>
            {stats.skippedTotal > 0 && (
              <p className="mt-2 text-[11px] text-muted">Пропущено тренировок: {stats.skippedTotal}</p>
            )}
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink">История замеров</p>
              <button type="button" className="text-xs text-accent" onClick={openAdd}>
                + добавить
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {sorted.map((m, index) => {
                const older = sorted[index + 1];
                const diff =
                  m.weightKg != null && older?.weightKg != null
                    ? m.weightKg - older.weightKg
                    : null;
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="text-ink">{formatDayMonth(m.date)}</p>
                      <p className="text-[11px] text-muted">
                        жир {formatNumber(m.bodyFatPct)} % · мышцы {formatNumber(m.muscleKg)} кг
                        {m.circumferences?.waist != null
                          ? ` · талия ${formatNumber(m.circumferences.waist)} см`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="text-right">
                        <p className="font-medium text-ink">{formatNumber(m.weightKg)} кг</p>
                        {diff != null && (
                          <p className={`text-[11px] ${deltaTone(diff, 'down')}`}>
                            {formatSigned(diff)} кг
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        className="flex h-9 w-8 items-center justify-center rounded-lg text-muted"
                        aria-label={`Изменить замер от ${formatDayMonth(m.date)}`}
                        onClick={() => openEdit(m)}
                      >
                        <span className="text-[11px] font-medium text-accent">изм.</span>
                      </button>
                      <button
                        type="button"
                        className="flex h-9 w-8 items-center justify-center rounded-lg text-danger"
                        aria-label={`Удалить замер от ${formatDayMonth(m.date)}`}
                        onClick={() => void removeMeasurement(m)}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      <p className="px-1 text-xs leading-relaxed text-muted">
        Замеры вносятся раз в 1–2 недели. ИМТ и безжировая масса рассчитываются автоматически,
        если поля оставлены пустыми.
      </p>

      <MeasurementSheet
        open={sheet.open}
        onClose={() => setSheet((prev) => ({ ...prev, open: false }))}
        initialDate={sheet.date}
        measurement={sheet.measurement}
      />
    </div>
  );
}
