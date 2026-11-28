import type { Sex } from '../types';

export function roundTo(n: number, digits = 1): number {
  const k = 10 ** digits;
  return Math.round(n * k) / k;
}

export function bmi(weightKg?: number | null, heightCm?: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return roundTo(weightKg / (m * m), 1);
}

export function leanMass(
  weightKg?: number | null,
  bodyFatPct?: number | null,
): number | null {
  if (!weightKg || bodyFatPct == null) return null;
  return roundTo(weightKg - (weightKg * bodyFatPct) / 100, 1);
}

export function ageFromBirthDate(birthDate?: string | null, at: Date = new Date()): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return null;
  let age = at.getFullYear() - b.getFullYear();
  const m = at.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && at.getDate() < b.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

/** Формула Миффлина — Сан Жеора */
export function mifflinStJeor(
  sex: Sex,
  weightKg?: number | null,
  heightCm?: number | null,
  age?: number | null,
): number | null {
  if (!weightKg || !heightCm || age == null) return null;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(base + (sex === 'male' ? 5 : -161));
}

export function tdee(bmrKcal: number, activityFactor: number): number {
  return Math.round(bmrKcal * activityFactor);
}

export interface MacroPlan {
  tdee: number;
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
}

export interface MacroOptions {
  bmrKcal: number;
  bmrFormula?: number | null;
  activityFactor: number;
  /** Дефицит в процентах от TDEE */
  deficitPct: number;
  weightKg: number;
  /** Вес, от которого считаем белок (для цели по весу — целевой) */
  proteinRefKg: number;
}

/**
 * Целевые калории и БЖУ. Для рекомпозиции база BMR берётся как нижняя граница
 * из введённого значения и пересчёта по формуле (F-18, примечания раздела 2).
 */
export function calcMacros(opts: MacroOptions): MacroPlan {
  const base =
    opts.bmrFormula != null ? Math.min(opts.bmrKcal, opts.bmrFormula) : opts.bmrKcal;
  const tdeeValue = tdee(base, opts.activityFactor);
  const kcal = Math.round((tdeeValue * (1 - opts.deficitPct / 100)) / 5) * 5;
  const proteinG = Math.round(2 * opts.proteinRefKg);
  const fatG = Math.round(0.8 * opts.weightKg);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  return { tdee: tdeeValue, kcal, proteinG, fatG, carbsG };
}

export function formatNumber(n?: number | null, digits = 1): string {
  if (n == null || Number.isNaN(n)) return '—';
  return n.toLocaleString('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function formatSigned(n?: number | null, digits = 1): string {
  if (n == null || Number.isNaN(n)) return '—';
  const v = formatNumber(Math.abs(n), digits);
  if (n === 0) return '0';
  return (n > 0 ? '+' : '−') + v;
}

/** Парсит первое целое из строки повторений: «8–10» → 8 */
export function parseFirstNumber(reps: string): number {
  const m = reps.match(/\d+/);
  return m ? Number(m[0]) : 0;
}

/** Возраст по умолчанию из даты рождения или null */
export function ageOrNull(birthDate?: string | null): number | null {
  return ageFromBirthDate(birthDate);
}
