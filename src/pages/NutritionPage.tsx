import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { NutritionEntrySheet } from '../components/NutritionEntrySheet';
import { NutritionTargetSheet } from '../components/NutritionTargetSheet';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../components/icons';
import { Badge, EmptyState } from '../components/ui';
import { db } from '../db/db';
import { ageFromBirthDate, formatNumber, mifflinStJeor, tdee } from '../lib/calc';
import { addDaysKey, formatDateRu, isTodayKey, todayKey } from '../lib/dates';
import { MEAL_TYPES, mealLabel, sumNutrition } from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import type { MealType, NutritionEntry } from '../types';

function CalorieRing({ consumed, target }: { consumed: number; target: number }) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const ratio = target > 0 ? Math.min(1, consumed / target) : 0;
  const remaining = target > 0 ? Math.round(target - consumed) : 0;
  const over = target > 0 && consumed > target;
  const color = over ? 'var(--danger)' : 'var(--accent)';

  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" role="img" aria-label="Остаток калорий">
      <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--line)" strokeWidth="10" />
      {ratio > 0 && (
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${circumference * ratio} ${circumference}`}
          transform="rotate(-90 60 60)"
          style={{ transition: 'stroke-dasharray 300ms ease' }}
        />
      )}
      <text x="60" y="56" textAnchor="middle" fontSize="20" fontWeight="600" fill="var(--ink)">
        {target > 0 ? formatNumber(remaining, 0) : '—'}
      </text>
      <text x="60" y="73" textAnchor="middle" fontSize="9" fill="var(--muted)">
        {over ? 'перебор, ккал' : 'ккал осталось'}
      </text>
    </svg>
  );
}

function MacroBar({
  label,
  consumed,
  target,
}: {
  label: string;
  consumed: number;
  target: number;
}) {
  const pct = target > 0 ? Math.min(100, (consumed / target) * 100) : 0;
  const over = target > 0 && consumed > target;
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-muted">{label}</span>
        <span className="font-medium text-ink">
          {formatNumber(consumed, 0)} / {formatNumber(target, 0)} г
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
        <div
          className={`h-full rounded-full ${over ? 'bg-danger' : 'bg-accent'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function NutritionPage() {
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);

  const [date, setDate] = useState<string>(() => todayKey());
  const [targetOpen, setTargetOpen] = useState(false);
  const [entrySheet, setEntrySheet] = useState<{
    open: boolean;
    meal: MealType;
    entry?: NutritionEntry;
  }>({ open: false, meal: 'breakfast' });

  const profile = useLiveQuery(
    async () => (activeProfileId ? db.profiles.get(activeProfileId) : undefined),
    [activeProfileId],
  );
  const target = useLiveQuery(
    async () => (activeProfileId ? db.targets.get(activeProfileId) : undefined),
    [activeProfileId],
  );
  const latest = useLiveQuery(
    async () => {
      if (!activeProfileId) return undefined;
      const list = await db.measurements.where('profileId').equals(activeProfileId).toArray();
      return list.sort((a, b) => b.date.localeCompare(a.date))[0];
    },
    [activeProfileId],
  );
  const entries =
    useLiveQuery(
      async () =>
        activeProfileId
          ? db.nutrition
              .where('[profileId+date]')
              .equals([activeProfileId, date])
              .toArray()
          : [],
      [activeProfileId, date],
    ) ?? [];
  const templates =
    useLiveQuery(
      async () => {
        if (!activeProfileId) return [];
        const list = await db.nutrition
          .where('profileId')
          .equals(activeProfileId)
          .filter((entry) => Boolean(entry.isTemplate))
          .toArray();
        return list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
      },
      [activeProfileId],
    ) ?? [];

  const age = ageFromBirthDate(profile?.birthDate);
  const bmrFormula = profile
    ? mifflinStJeor(profile.sex, latest?.weightKg, profile.heightCm, age)
    : null;

  const totals = useMemo(() => sumNutrition(entries), [entries]);
  const byMeal = useMemo(() => {
    const map = new Map<MealType, NutritionEntry[]>();
    for (const meal of MEAL_TYPES) map.set(meal.value, []);
    for (const entry of entries) {
      const list = map.get(entry.mealType) ?? [];
      list.push(entry);
      map.set(entry.mealType, list);
    }
    return map;
  }, [entries]);

  const targetKcal = target?.targetKcal ?? 0;
  const remaining = targetKcal - totals.kcal;

  function openAdd(meal: MealType) {
    setEntrySheet({ open: true, meal });
  }

  function openEdit(entry: NutritionEntry) {
    setEntrySheet({ open: true, meal: entry.mealType, entry });
  }

  async function removeEntry(entry: NutritionEntry) {
    if (!window.confirm('Удалить этот приём пищи?')) return;
    try {
      await db.nutrition.delete(entry.id);
      notify('Приём пищи удалён');
    } catch (error) {
      console.error('Не удалось удалить приём пищи', error);
      notify('Не удалось удалить приём пищи');
    }
  }

  async function addFromTemplate(template: NutritionEntry) {
    if (!activeProfileId) return;
    try {
      await db.nutrition.add({
        id: `${template.id}-${Date.now().toString(36)}`,
        profileId: activeProfileId,
        date,
        mealType: template.mealType,
        name: template.name,
        kcal: template.kcal,
        proteinG: template.proteinG,
        fatG: template.fatG,
        carbsG: template.carbsG,
      });
      notify('Добавлено из шаблона');
    } catch (error) {
      console.error('Не удалось добавить из шаблона', error);
      notify('Не удалось добавить из шаблона');
    }
  }

  async function removeTemplate(template: NutritionEntry) {
    if (!window.confirm(`Удалить шаблон «${template.name}»?`)) return;
    try {
      await db.nutrition.delete(template.id);
      notify('Шаблон удалён');
    } catch (error) {
      console.error('Не удалось удалить шаблон', error);
      notify('Не удалось удалить шаблон');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Питание</h1>
        <button
          type="button"
          className="btn btn-ghost px-3 py-2 text-sm"
          onClick={() => setTargetOpen(true)}
        >
          <PencilIcon className="h-4 w-4" /> Цель
        </button>
      </div>

      <div className="card flex items-center justify-between p-2">
        <button
          type="button"
          aria-label="Предыдущий день"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-muted"
          onClick={() => setDate((d) => addDaysKey(d, -1))}
        >
          <ChevronLeftIcon />
        </button>
        <button type="button" className="px-2 text-center" onClick={() => setDate(todayKey())}>
          <span className="block text-sm font-medium text-ink">{formatDateRu(date, true)}</span>
          <span className="block text-[11px] text-muted">
            {isTodayKey(date) ? 'сегодня' : 'вернуться к сегодня'}
          </span>
        </button>
        <button
          type="button"
          aria-label="Следующий день"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-muted"
          onClick={() => setDate((d) => addDaysKey(d, 1))}
        >
          <ChevronRightIcon />
        </button>
      </div>

      {!target && (
        <EmptyState
          title="Цель по питанию не задана"
          text="Рассчитайте калории и БЖУ по формулам, затем ведите дневник."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setTargetOpen(true)}>
              Рассчитать цель
            </button>
          }
        />
      )}

      {target && (
        <div className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-ink">Остаток на день</p>
            {target.manualOverride && <Badge>значения вручную</Badge>}
          </div>

          <div className="mt-3 flex items-center gap-4">
            <CalorieRing consumed={totals.kcal} target={targetKcal} />
            <div className="min-w-0 flex-1 space-y-2.5">
              <MacroBar label="Белки" consumed={totals.proteinG} target={target.proteinG} />
              <MacroBar label="Жиры" consumed={totals.fatG} target={target.fatG} />
              <MacroBar label="Углеводы" consumed={totals.carbsG} target={target.carbsG} />
            </div>
          </div>

          <p className="mt-3 text-xs text-muted">
            Съедено {formatNumber(totals.kcal, 0)} из {formatNumber(targetKcal, 0)} ккал
            {targetKcal > 0 && (
              <>
                {' · '}
                <span className={remaining < 0 ? 'font-medium text-danger' : 'font-medium text-good'}>
                  {remaining < 0
                    ? `перебор ${formatNumber(Math.abs(remaining), 0)} ккал`
                    : `осталось ${formatNumber(remaining, 0)} ккал`}
                </span>
              </>
            )}
          </p>

          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Коэффициент активности ×{formatNumber(target.activityFactor, 3)}
            {latest?.bmrKcal != null
              ? ` · BMR ${formatNumber(latest.bmrKcal, 0)} ккал · TDEE ≈ ${formatNumber(
                  tdee(latest.bmrKcal, target.activityFactor),
                  0,
                )} ккал`
              : ''}
            {target.deficitPct != null ? ` · дефицит ${formatNumber(target.deficitPct, 1)} %` : ''}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="section-title text-base">Дневник</h2>
        <button
          type="button"
          className="text-xs font-medium text-accent"
          onClick={() => openAdd('breakfast')}
        >
          + приём пищи
        </button>
      </div>

      <div className="space-y-3">
        {MEAL_TYPES.map((meal) => {
          const list = byMeal.get(meal.value) ?? [];
          const mealTotals = sumNutrition(list);
          return (
            <div key={meal.value} className="card p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">{meal.label}</p>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted">
                    {formatNumber(mealTotals.kcal, 0)} ккал
                  </span>
                  <button
                    type="button"
                    aria-label={`Добавить в ${meal.label.toLowerCase()}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface text-accent"
                    onClick={() => openAdd(meal.value)}
                  >
                    <PlusIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {list.length === 0 ? (
                <p className="mt-1 text-xs text-muted">Нет записей</p>
              ) : (
                <div className="mt-1 space-y-2">
                  {list.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-2 border-t border-line pt-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm text-ink">{entry.name}</p>
                        <p className="text-[11px] text-muted">
                          Б {formatNumber(entry.proteinG, 0)} · Ж {formatNumber(entry.fatG, 0)} · У{' '}
                          {formatNumber(entry.carbsG, 0)} г
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <p className="whitespace-nowrap text-sm font-medium text-ink">
                          {formatNumber(entry.kcal, 0)} ккал
                        </p>
                        <button
                          type="button"
                          aria-label={`Изменить ${entry.name}`}
                          className="flex h-9 w-8 items-center justify-center rounded-lg text-accent"
                          onClick={() => openEdit(entry)}
                        >
                          <PencilIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Удалить ${entry.name}`}
                          className="flex h-9 w-8 items-center justify-center rounded-lg text-danger"
                          onClick={() => void removeEntry(entry)}
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {templates.length > 0 && (
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-ink">Шаблоны приёмов</p>
            <Badge>{templates.length}</Badge>
          </div>
          <p className="mt-1 text-[11px] text-muted">
            Добавляются в выбранный день в один тап.
          </p>
          <div className="mt-2 space-y-2">
            {templates.map((template) => (
              <div key={template.id} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink">{template.name}</p>
                  <p className="text-[11px] text-muted">
                    {mealLabel(template.mealType)} · {formatNumber(template.kcal, 0)} ккал · Б{' '}
                    {formatNumber(template.proteinG, 0)} · Ж {formatNumber(template.fatG, 0)} · У{' '}
                    {formatNumber(template.carbsG, 0)} г
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Добавить шаблон ${template.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-accentSoft text-accent"
                    onClick={() => void addFromTemplate(template)}
                  >
                    <PlusIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Удалить шаблон ${template.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-danger"
                    onClick={() => void removeTemplate(template)}
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="px-1 text-xs leading-relaxed text-muted">
        Цель пересчитывается по кнопке в карточке «Цель». Все значения редактируются вручную; базы
        продуктов нет — калории и БЖУ вводятся с упаковки.
      </p>

      <NutritionTargetSheet
        open={targetOpen}
        onClose={() => setTargetOpen(false)}
        target={target}
        profile={profile}
        latest={latest}
        bmrFormula={bmrFormula}
      />

      <NutritionEntrySheet
        open={entrySheet.open}
        onClose={() => setEntrySheet((prev) => ({ ...prev, open: false }))}
        date={date}
        defaultMeal={entrySheet.meal}
        entry={entrySheet.entry}
        templates={templates}
      />
    </div>
  );
}
