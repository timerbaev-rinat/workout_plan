import { calcMacros, type MacroPlan } from './calc';
import type { MealType, Measurement, NutritionEntry, NutritionTarget, Profile } from '../types';

export const MEAL_TYPES: { value: MealType; label: string; short: string }[] = [
  { value: 'breakfast', label: 'Завтрак', short: 'Завтр.' },
  { value: 'lunch', label: 'Обед', short: 'Обед' },
  { value: 'dinner', label: 'Ужин', short: 'Ужин' },
  { value: 'snack', label: 'Перекус', short: 'Перекус' },
];

export function mealLabel(type: MealType): string {
  return MEAL_TYPES.find((item) => item.value === type)?.label ?? 'Приём пищи';
}

export const ACTIVITY_OPTIONS: { value: number; label: string; hint: string }[] = [
  { value: 1.2, label: '1,2', hint: 'сидячий образ жизни' },
  { value: 1.375, label: '1,375', hint: 'лёгкая активность, 3 силовые в неделю' },
  { value: 1.55, label: '1,55', hint: 'средняя активность, 4–5 тренировок' },
  { value: 1.65, label: '1,65', hint: 'высокая активность' },
  { value: 1.725, label: '1,725', hint: 'очень высокая активность' },
];

export interface NutritionTotals {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
}

export function sumNutrition(entries: NutritionEntry[]): NutritionTotals {
  return entries.reduce<NutritionTotals>(
    (acc, entry) => ({
      kcal: acc.kcal + (entry.kcal || 0),
      proteinG: acc.proteinG + (entry.proteinG || 0),
      fatG: acc.fatG + (entry.fatG || 0),
      carbsG: acc.carbsG + (entry.carbsG || 0),
    }),
    { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
  );
}

/** Снижение веса — если у профиля есть цель легче текущего веса. */
export function isWeightLossProfile(
  profile?: Profile,
  latest?: Measurement,
): boolean {
  return (
    profile?.goalWeightKg != null &&
    latest?.weightKg != null &&
    profile.goalWeightKg < latest.weightKg
  );
}

export function deficitRange(weightLoss: boolean): { min: number; max: number } {
  return weightLoss ? { min: 15, max: 25 } : { min: 10, max: 15 };
}

export function defaultDeficitPct(profile?: Profile, latest?: Measurement): number {
  return isWeightLossProfile(profile, latest) ? 20 : 12.5;
}

/** Вес, от которого считается белок: для снижения веса — целевой (F-18). */
export function proteinReferenceKg(
  profile?: Profile,
  latest?: Measurement,
): number | null {
  if (!latest?.weightKg) return null;
  if (isWeightLossProfile(profile, latest) && profile?.goalWeightKg != null) {
    return profile.goalWeightKg;
  }
  return latest.weightKg;
}

export interface TargetPlanOptions {
  profile?: Profile;
  latest?: Measurement;
  bmrFormula?: number | null;
  activityFactor: number;
  deficitPct: number;
}

/** Расчёт целей по калориям и БЖУ по формулам раздела 4.5 / F-18. */
export function computeTargetPlan(options: TargetPlanOptions): MacroPlan | null {
  const { profile, latest, bmrFormula, activityFactor, deficitPct } = options;
  if (!latest?.weightKg) return null;
  const bmr = latest.bmrKcal ?? bmrFormula ?? null;
  if (!bmr) return null;
  const proteinRef = proteinReferenceKg(profile, latest);
  if (!proteinRef) return null;
  return calcMacros({
    bmrKcal: bmr,
    bmrFormula,
    activityFactor,
    deficitPct,
    weightKg: latest.weightKg,
    proteinRefKg: proteinRef,
  });
}

export function targetAsPlan(target: NutritionTarget): MacroPlan {
  return {
    tdee: 0,
    kcal: target.targetKcal,
    proteinG: target.proteinG,
    fatG: target.fatG,
    carbsG: target.carbsG,
  };
}

export function defaultTarget(profileId: string): NutritionTarget {
  return {
    profileId,
    activityFactor: 1.375,
    targetKcal: 0,
    proteinG: 0,
    fatG: 0,
    carbsG: 0,
    manualOverride: false,
    deficitPct: 12.5,
  };
}
