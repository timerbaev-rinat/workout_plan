import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MeasurementSheet } from '../components/MeasurementSheet';
import { ChevronLeftIcon, PencilIcon, PlusIcon, TrashIcon } from '../components/icons';
import { Badge, EmptyState } from '../components/ui';
import { db } from '../db/db';
import {
  ageFromBirthDate,
  formatNumber,
  formatSigned,
  leanMass,
  mifflinStJeor,
} from '../lib/calc';
import { formatDayMonth } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { Measurement } from '../types';

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface px-3 py-2">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="text-sm font-medium text-ink">{value}</p>
    </div>
  );
}

const CIRCUMFERENCE_LABELS: { key: keyof NonNullable<Measurement['circumferences']>; label: string }[] =
  [
    { key: 'waist', label: 'Талия' },
    { key: 'hips', label: 'Бёдра' },
    { key: 'chest', label: 'Грудь' },
    { key: 'arm', label: 'Рука' },
    { key: 'thigh', label: 'Бедро' },
  ];

export function ProfilePage() {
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

  const [sheet, setSheet] = useState<{
    open: boolean;
    measurement?: Measurement;
  }>({ open: false });

  const sorted = useMemo(
    () => [...measurements].sort((a, b) => b.date.localeCompare(a.date)),
    [measurements],
  );
  const latest = sorted[0];
  const age = ageFromBirthDate(profile?.birthDate);
  const formulaBmr = profile
    ? mifflinStJeor(profile.sex, latest?.weightKg, profile.heightCm, age)
    : null;
  const computedLean = leanMass(latest?.weightKg, latest?.bodyFatPct);
  const circumferenceItems = CIRCUMFERENCE_LABELS.filter(
    (item) => latest?.circumferences?.[item.key] != null,
  );

  function openAdd() {
    setSheet({ open: true });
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
      <Link to="/more" className="flex items-center gap-1 text-sm text-muted">
        <ChevronLeftIcon className="h-4 w-4" /> Ещё
      </Link>

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">{profile?.name ?? 'Профиль'}</h1>
          <p className="mt-0.5 text-xs text-muted">
            {profile?.sex === 'male' ? 'мужской' : 'женский'}
            {age != null ? ` · ${age} лет` : ' · возраст не указан'}
            {profile ? ` · рост ${profile.heightCm} см` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-primary shrink-0 px-3 py-2 text-sm" onClick={openAdd}>
          <PlusIcon className="h-4 w-4" /> Замер
        </button>
      </div>

      {!latest && (
        <EmptyState
          title="Замеров пока нет"
          text="Внесите первый замер с распечатки анализатора состава тела."
          action={
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              <PlusIcon className="h-5 w-5" /> Новый замер
            </button>
          }
        />
      )}

      {latest && (
        <>
          <div className="card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink">Последний замер</p>
              <div className="flex items-center gap-2">
                <Badge tone="accent">{formatDayMonth(latest.date)}</Badge>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-accent"
                  aria-label="Изменить последний замер"
                  onClick={() => openEdit(latest)}
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Metric label="Вес" value={`${formatNumber(latest.weightKg)} кг`} />
              <Metric label="Жир" value={`${formatNumber(latest.bodyFatPct)} %`} />
              <Metric label="Мышцы" value={`${formatNumber(latest.muscleKg)} кг`} />
              <Metric label="Вода" value={`${formatNumber(latest.waterL)} л`} />
              <Metric label="Белок" value={`${formatNumber(latest.proteinKg)} кг`} />
              <Metric label="Минералы" value={`${formatNumber(latest.mineralsKg)} кг`} />
              <Metric label="Висцеральный жир" value={formatNumber(latest.visceralFat, 0)} />
              <Metric label="ИМТ" value={formatNumber(latest.bmi)} />
              <Metric
                label="Безжировая масса"
                value={`${formatNumber(latest.leanMassKg ?? computedLean)} кг`}
              />
              <Metric label="BMR" value={`${formatNumber(latest.bmrKcal, 0)} ккал`} />
            </div>

            {circumferenceItems.length > 0 && (
              <div className="mt-3">
                <p className="text-[11px] uppercase tracking-wide text-muted">Обхваты</p>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {circumferenceItems.map((item) => (
                    <Metric
                      key={item.key}
                      label={item.label}
                      value={`${formatNumber(latest.circumferences?.[item.key])} см`}
                    />
                  ))}
                </div>
              </div>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Поля соответствуют распечатке анализатора состава тела. ИМТ и безжировая масса
              рассчитываются автоматически, если не заполнены.
              {formulaBmr != null && latest.bmrKcal != null && (
                <>
                  {' '}
                  Пересчёт BMR по формуле Миффлина–Сан Жеора ≈ {formulaBmr} ккал; в расчёте
                  калорий используется нижняя граница из двух оценок.
                </>
              )}
            </p>
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink">История замеров</p>
              <button type="button" className="text-xs text-accent" onClick={openAdd}>
                + добавить
              </button>
            </div>
            <div className="mt-2 space-y-2.5">
              {sorted.map((m, index) => {
                const older = sorted[index + 1];
                const diff =
                  m.weightKg != null && older?.weightKg != null
                    ? m.weightKg - older.weightKg
                    : null;
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm text-ink">{formatDayMonth(m.date)}</p>
                      <p className="text-[11px] text-muted">
                        жир {formatNumber(m.bodyFatPct)} % · мышцы {formatNumber(m.muscleKg)} кг
                        {m.visceralFat != null ? ` · висц. ${m.visceralFat}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="text-right">
                        <p className="text-sm font-medium text-ink">
                          {formatNumber(m.weightKg)} кг
                        </p>
                        {diff != null && (
                          <p
                            className={`text-[11px] ${
                              diff < 0 ? 'text-good' : diff > 0 ? 'text-warn' : 'text-muted'
                            }`}
                          >
                            {formatSigned(diff)} кг
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-accent"
                        aria-label={`Изменить замер от ${formatDayMonth(m.date)}`}
                        onClick={() => openEdit(m)}
                      >
                        <PencilIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-danger"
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
        Замеры вносятся с распечатки анализатора состава тела, обхваты — опционально. Динамика по
        каждой метрике — на экране «Прогресс».
      </p>

      <MeasurementSheet
        open={sheet.open}
        onClose={() => setSheet((prev) => ({ ...prev, open: false }))}
        measurement={sheet.measurement}
      />
    </div>
  );
}
