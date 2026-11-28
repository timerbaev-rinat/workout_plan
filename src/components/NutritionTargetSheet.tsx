import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { formatNumber } from '../lib/calc';
import {
  ACTIVITY_OPTIONS,
  computeTargetPlan,
  defaultDeficitPct,
  deficitRange,
  isWeightLossProfile,
} from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import type { Measurement, NutritionTarget, Profile } from '../types';
import { Field } from './ui';
import { Sheet } from './Sheet';

function parseNum(value: string): number | undefined {
  const normalized = value.trim().replace(',', '.');
  if (normalized === '') return undefined;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : undefined;
}

export function NutritionTargetSheet({
  open,
  onClose,
  target,
  profile,
  latest,
  bmrFormula,
}: {
  open: boolean;
  onClose: () => void;
  target?: NutritionTarget;
  profile?: Profile;
  latest?: Measurement;
  bmrFormula?: number | null;
}) {
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);

  const weightLoss = isWeightLossProfile(profile, latest);
  const range = deficitRange(weightLoss);

  const [activityFactor, setActivityFactor] = useState(1.375);
  const [deficitPct, setDeficitPct] = useState('12.5');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carbs, setCarbs] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActivityFactor(target?.activityFactor ?? 1.375);
    setDeficitPct(String(target?.deficitPct ?? defaultDeficitPct(profile, latest)));
    setKcal(target ? String(target.targetKcal) : '');
    setProtein(target ? String(target.proteinG) : '');
    setFat(target ? String(target.fatG) : '');
    setCarbs(target ? String(target.carbsG) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, target?.profileId, profile?.id, latest?.id]);

  const deficitNum = parseNum(deficitPct) ?? defaultDeficitPct(profile, latest);
  const preview = computeTargetPlan({
    profile,
    latest,
    bmrFormula,
    activityFactor,
    deficitPct: deficitNum,
  });

  function applyPlan() {
    if (!preview) {
      notify('Для расчёта нужен замер с весом и BMR');
      return;
    }
    setKcal(String(preview.kcal));
    setProtein(String(preview.proteinG));
    setFat(String(preview.fatG));
    setCarbs(String(preview.carbsG));
    notify('Значения пересчитаны по формулам');
  }

  async function save() {
    if (!activeProfileId) return;
    const targetKcal = parseNum(kcal);
    if (targetKcal == null || targetKcal <= 0) {
      notify('Укажите целевую калорийность');
      return;
    }
    const proteinG = parseNum(protein) ?? 0;
    const fatG = parseNum(fat) ?? 0;
    const carbsG = parseNum(carbs) ?? 0;
    const manualOverride =
      !preview ||
      preview.kcal !== targetKcal ||
      preview.proteinG !== proteinG ||
      preview.fatG !== fatG ||
      preview.carbsG !== carbsG;

    setSaving(true);
    try {
      await db.targets.put({
        profileId: activeProfileId,
        activityFactor,
        targetKcal,
        proteinG,
        fatG,
        carbsG,
        manualOverride,
        deficitPct: deficitNum,
      });
      notify('Цель по питанию сохранена');
      onClose();
    } catch (error) {
      console.error('Не удалось сохранить цель по питанию', error);
      notify('Не удалось сохранить цель');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Цель по питанию">
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-muted">
          Расчёт: TDEE = BMR × коэффициент активности, затем дефицит. Белок — 2 г/кг
          {weightLoss ? ' целевого веса' : ' веса'}, жиры — 0,8 г/кг, углеводы — остаток
          калорий. Все значения можно поправить вручную.
        </p>

        <div>
          <p className="label">Коэффициент активности</p>
          <div className="flex flex-wrap gap-1.5">
            {ACTIVITY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setActivityFactor(option.value)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  activityFactor === option.value
                    ? 'border-accent bg-accent text-accent-ink'
                    : 'border-line bg-surface text-muted'
                }`}
              >
                ×{option.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-muted">
            {ACTIVITY_OPTIONS.find((o) => o.value === activityFactor)?.hint}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <p className="label mb-0">Дефицит от TDEE</p>
            <span className="text-sm font-medium text-ink">{formatNumber(deficitNum, 1)} %</span>
          </div>
          <input
            type="range"
            min={range.min}
            max={range.max}
            step={0.5}
            value={deficitNum}
            onChange={(e) => setDeficitPct(e.target.value)}
            className="mt-2 w-full accent-[var(--accent)]"
          />
          <p className="mt-1 text-[11px] text-muted">
            {weightLoss
              ? 'Снижение веса: рекомендуемый диапазон 15–25 %.'
              : 'Рекомпозиция: рекомендуемый диапазон 10–15 %.'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface px-3 py-2.5 text-xs text-muted">
          {latest?.weightKg != null ? (
            <>
              Текущий вес {formatNumber(latest.weightKg)} кг
              {latest.bmrKcal != null ? ` · BMR ${formatNumber(latest.bmrKcal, 0)} ккал` : ''}
              {bmrFormula != null ? ` · формула ${formatNumber(bmrFormula, 0)} ккал` : ''}
              {preview != null ? ` · TDEE ≈ ${formatNumber(preview.tdee, 0)} ккал` : ''}
            </>
          ) : (
            'Добавьте замер с весом и BMR, чтобы рассчитать цель по формулам.'
          )}
        </div>

        <button type="button" className="btn btn-soft w-full" onClick={applyPlan}>
          Пересчитать по формулам
        </button>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Калории, ккал">
            <input
              type="number"
              inputMode="numeric"
              className="input"
              placeholder="0"
              value={kcal}
              onChange={(e) => setKcal(e.target.value)}
            />
          </Field>
          <Field label="Белки, г">
            <input
              type="number"
              inputMode="numeric"
              className="input"
              placeholder="0"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
            />
          </Field>
          <Field label="Жиры, г">
            <input
              type="number"
              inputMode="numeric"
              className="input"
              placeholder="0"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
            />
          </Field>
          <Field label="Углеводы, г">
            <input
              type="number"
              inputMode="numeric"
              className="input"
              placeholder="0"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
            />
          </Field>
        </div>

        <p className="text-[11px] leading-relaxed text-muted">
          Пересчёт выполняется по кнопке, а не автоматически: после изменения веса или замеров
          нажмите «Пересчитать по формулам».
        </p>

        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={saving}
          onClick={() => void save()}
        >
          {saving ? 'Сохраняем…' : 'Сохранить цель'}
        </button>
      </div>
    </Sheet>
  );
}
