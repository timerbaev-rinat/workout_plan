export type Sex = 'male' | 'female';
export type Theme = 'system' | 'light' | 'dark';

export interface Profile {
  id: string;
  name: string;
  sex: Sex;
  birthDate?: string;
  heightCm: number;
  createdAt: string;
  /** Цель по весу (F-16a), опционально */
  goalWeightKg?: number;
  /** Целевая дата, ISO */
  goalDate?: string;
}

export interface Circumferences {
  waist?: number;
  hips?: number;
  chest?: number;
  arm?: number;
  thigh?: number;
}

export interface Measurement {
  id: string;
  profileId: string;
  date: string;
  weightKg?: number;
  bodyFatPct?: number;
  muscleKg?: number;
  waterL?: number;
  proteinKg?: number;
  mineralsKg?: number;
  visceralFat?: number;
  bmi?: number;
  leanMassKg?: number;
  bmrKcal?: number;
  circumferences?: Circumferences;
  source?: 'analyzer' | 'manual';
  note?: string;
}

export type ExerciseLoadType = 'bodyweight' | 'free' | 'machine';

export interface Exercise {
  name: string;
  group: string;
  sets: number;
  reps: string;
  restSec: number;
  weightNote?: string;
  /** Запасной вариант, если тренажёр занят */
  alternative?: string;
  /** Тип нагрузки — влияет на поля лога (у bodyweight нет веса) */
  load?: ExerciseLoadType;
}

export interface Session {
  title: string;
  focus: string;
  blocks: Exercise[][];
  notes?: string;
}

export interface PlanTemplate {
  id: string;
  title: string;
  audience: Sex | 'both';
  level: 'beginner' | 'intermediate';
  daysPerWeek: number;
  goal: string;
  description: string;
  schedule: number[];
  sessions: Session[];
  rules?: string[];
}

export interface SetLog {
  weight: number;
  reps: number;
  done: boolean;
}

export interface ExerciseLog {
  exercise: string;
  sets: SetLog[];
}

export type SessionStatus = 'planned' | 'completed' | 'skipped';

export interface ScheduledSession {
  id: string;
  profileId: string;
  date: string;
  title: string;
  sourcePlanId?: string;
  sessionIndex?: number;
  customWorkoutId?: string;
  /** Снимок структуры занятия на момент назначения */
  session?: Session;
  status: SessionStatus;
  completedAt?: string;
  log?: ExerciseLog[];
  notes?: string;
}

export interface RecurrenceRule {
  id: string;
  profileId: string;
  planId: string;
  daysOfWeek: number[];
  startDate: string;
  endDate?: string;
}

export interface CustomExercise {
  name: string;
  type: ExerciseLoadType;
  sets: number;
  reps: string;
  restSec: number;
  weightNote?: string;
  group?: string;
}

export interface CustomWorkout {
  id: string;
  profileId: string;
  title: string;
  category: string;
  exercises: CustomExercise[];
  createdAt: string;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface NutritionEntry {
  id: string;
  profileId: string;
  date: string;
  mealType: MealType;
  name: string;
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  isTemplate?: boolean;
}

export interface NutritionTarget {
  profileId: string;
  activityFactor: number;
  targetKcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  manualOverride: boolean;
  /** Дефицит от TDEE, % (F-18). Может отсутствовать у старых записей. */
  deficitPct?: number;
}

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

export interface Settings {
  key: string;
  activeProfileId: string;
  theme: Theme;
  reminders: ReminderSettings;
  schemaVersion: number;
  /** id тренажёров, отсутствующих в зале пользователя */
  hiddenMachines?: string[];
}

export interface RecommendedExercise {
  name: string;
  type: ExerciseLoadType;
  sets: number;
  reps: string;
  restSec: number;
  group: string;
}

export interface WorkoutCategory {
  id: string;
  title: string;
  sex: Sex | 'both';
  /** Теги мышц для фильтра каталога тренажёров */
  muscles: string[];
  male?: RecommendedExercise[];
  female?: RecommendedExercise[];
  alternativesM?: string[];
  alternativesF?: string[];
}

export interface Machine {
  id: string;
  name: string;
  muscles: string[];
  optional: boolean;
  exercisesM: string;
  exercisesF: string;
}

export interface LibraryExercise {
  id: string;
  name: string;
  group: string;
  type: ExerciseLoadType;
  description: string;
}
