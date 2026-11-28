import type { Measurement, NutritionTarget, Profile, Settings } from '../types';
import { NO_SEED_KEY } from '../lib/constants';
import { isoNow, todayKey } from '../lib/dates';
import { db } from './db';

export const PROFILE_IDS = { p1: 'p1', p2: 'p2', p3: 'p3' } as const;

const PROFILES: Profile[] = [
  {
    id: PROFILE_IDS.p1,
    name: 'Он',
    sex: 'male',
    birthDate: '1984-01-01',
    heightCm: 171,
    createdAt: isoNow(),
  },
  {
    id: PROFILE_IDS.p2,
    name: 'Она',
    sex: 'female',
    birthDate: '1988-01-01',
    heightCm: 168,
    createdAt: isoNow(),
  },
  {
    id: PROFILE_IDS.p3,
    name: 'Она (П3)',
    sex: 'female',
    birthDate: '1994-01-01',
    heightCm: 166,
    createdAt: isoNow(),
    goalWeightKg: 71.2,
  },
];

function startMeasurements(date: string): Measurement[] {
  return [
    {
      id: 'm-p1-start',
      profileId: PROFILE_IDS.p1,
      date,
      weightKg: 79.8,
      bodyFatPct: 30.7,
      muscleKg: 31.4,
      waterL: 40.5,
      proteinKg: 11.1,
      mineralsKg: 3.6,
      visceralFat: 10,
      bmi: 27.6,
      leanMassKg: 55.3,
      bmrKcal: 1564,
      source: 'analyzer',
      note: 'Стартовый замер с распечатки анализатора состава тела.',
    },
    {
      id: 'm-p2-start',
      profileId: PROFILE_IDS.p2,
      date,
      weightKg: 72.8,
      bodyFatPct: 43.3,
      muscleKg: 22.3,
      waterL: 30.1,
      proteinKg: 8.1,
      mineralsKg: 3.0,
      visceralFat: 16,
      bmi: 26.7,
      leanMassKg: 41.3,
      bmrKcal: 1703,
      source: 'analyzer',
      note: 'Стартовый замер с распечатки анализатора состава тела.',
    },
    {
      id: 'm-p3-start',
      profileId: PROFILE_IDS.p3,
      date,
      weightKg: 92.1,
      bodyFatPct: 40.5,
      muscleKg: 30.7,
      waterL: 40.2,
      proteinKg: 10.9,
      visceralFat: 18,
      bmi: 33.4,
      leanMassKg: 54.8,
      bmrKcal: 1554,
      source: 'analyzer',
      note: 'Минералы не указаны — заполнить с распечатки анализатора.',
    },
  ];
}

const TARGETS: NutritionTarget[] = [
  {
    profileId: PROFILE_IDS.p1,
    activityFactor: 1.375,
    targetKcal: 1880,
    proteinG: 160,
    fatG: 64,
    carbsG: 166,
    manualOverride: false,
    deficitPct: 12.5,
  },
  {
    profileId: PROFILE_IDS.p2,
    activityFactor: 1.375,
    targetKcal: 1715,
    proteinG: 146,
    fatG: 58,
    carbsG: 152,
    manualOverride: false,
    deficitPct: 12.5,
  },
  {
    profileId: PROFILE_IDS.p3,
    activityFactor: 1.375,
    targetKcal: 1650,
    proteinG: 145,
    fatG: 70,
    carbsG: 110,
    manualOverride: false,
    deficitPct: 22.5,
  },
];

function defaultSettings(activeProfileId: string): Settings {
  return {
    key: 'app',
    activeProfileId,
    theme: 'dark',
    reminders: { enabled: false, hour: 19, minute: 0 },
    schemaVersion: 1,
    hiddenMachines: [],
  };
}

let seedPromise: Promise<void> | null = null;

async function seedIfEmptyInternal(): Promise<void> {
  const count = await db.profiles.count();
  if (count > 0) return;
  try {
    if (localStorage.getItem(NO_SEED_KEY) === '1') return;
  } catch {
    /* localStorage недоступен — продолжаем */
  }
  const date = todayKey();
  await db.transaction(
    'rw',
    db.profiles,
    db.measurements,
    db.targets,
    db.settings,
    async () => {
      await db.profiles.bulkAdd(PROFILES);
      await db.measurements.bulkAdd(startMeasurements(date));
      await db.targets.bulkAdd(TARGETS);
      await db.settings.put(defaultSettings(PROFILE_IDS.p1));
    },
  );
}

/** Наполняет базу стартовыми профилями П1/П2/П3, если она пуста. */
export function seedIfEmpty(): Promise<void> {
  if (!seedPromise) seedPromise = seedIfEmptyInternal();
  return seedPromise;
}

export { defaultSettings };
