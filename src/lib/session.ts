import type {
  CustomWorkout,
  Exercise,
  ExerciseLog,
  ScheduledSession,
  Session,
} from '../types';
import { getCategory } from '../data/categories';
import { getPlanSession } from '../data/plans';
import { parseFirstNumber } from './calc';

export function buildCustomSession(workout: CustomWorkout): Session {
  const category = getCategory(workout.category);
  const exercises: Exercise[] = workout.exercises.map((e) => ({
    name: e.name,
    group: e.group ?? '',
    sets: e.sets,
    reps: e.reps,
    restSec: e.restSec,
    weightNote: e.weightNote,
    load: e.type,
  }));
  return {
    title: workout.title,
    focus: category?.title ?? 'Своя тренировка',
    blocks: [exercises],
    notes: 'Своя тренировка, собрана в конструкторе.',
  };
}

export function flattenSession(session?: Session): Exercise[] {
  if (!session) return [];
  return session.blocks.flat();
}

/** Структура занятия: снимок в записи календаря или сессия из плана */
export function resolveSession(scheduled: ScheduledSession): Session | undefined {
  if (scheduled.session) return scheduled.session;
  return getPlanSession(scheduled.sourcePlanId, scheduled.sessionIndex);
}

/** Лог по умолчанию: подходы по числу sets, вес 0, повторения с нижней границы */
export function createEmptyLog(session?: Session): ExerciseLog[] {
  return flattenSession(session).map((exercise) => ({
    exercise: exercise.name,
    sets: Array.from({ length: Math.max(1, exercise.sets) }, () => ({
      weight: 0,
      reps: parseFirstNumber(exercise.reps),
      done: false,
    })),
  }));
}

/** Приводит сохранённый лог к текущей структуре занятия */
export function ensureLog(session: Session | undefined, existing?: ExerciseLog[]): ExerciseLog[] {
  const base = createEmptyLog(session);
  if (!existing || existing.length === 0) return base;
  return base.map((entry, i) => {
    const saved = existing[i];
    if (!saved || saved.exercise !== entry.exercise) return entry;
    return {
      exercise: entry.exercise,
      sets: entry.sets.map((set, j) => {
        const savedSet = saved.sets[j];
        return savedSet
          ? { weight: savedSet.weight ?? 0, reps: savedSet.reps ?? set.reps, done: !!savedSet.done }
          : set;
      }),
    };
  });
}

export function countDoneSets(log?: ExerciseLog[]): number {
  if (!log) return 0;
  return log.reduce((acc, e) => acc + e.sets.filter((s) => s.done).length, 0);
}

export function totalSets(log?: ExerciseLog[]): number {
  if (!log) return 0;
  return log.reduce((acc, e) => acc + e.sets.length, 0);
}
