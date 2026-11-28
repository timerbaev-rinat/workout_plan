import type { CustomWorkout, PlanTemplate, ScheduledSession } from '../types';
import { db } from '../db/db';
import { addDaysKey, nextWeekday } from './dates';
import { uid } from './id';
import { buildCustomSession } from './session';

/** Даты занятий: для каждого дня недели — первая дата ≥ startDate, затем weeks недель */
export function planDates(startDate: string, weekdays: number[], weeks: number): string[] {
  const dates = new Set<string>();
  for (const weekday of weekdays) {
    const first = nextWeekday(startDate, weekday);
    for (let week = 0; week < weeks; week += 1) {
      dates.add(addDaysKey(first, week * 7));
    }
  }
  return Array.from(dates).sort();
}

export async function assignPlan(
  plan: PlanTemplate,
  profileId: string,
  startDate: string,
  weekdays: number[],
  weeks: number,
): Promise<number> {
  const dates = planDates(startDate, weekdays, weeks);
  const rows: ScheduledSession[] = dates.map((date, index) => {
    const sessionIndex = index % plan.sessions.length;
    const session = plan.sessions[sessionIndex];
    return {
      id: uid(),
      profileId,
      date,
      title: session.title,
      sourcePlanId: plan.id,
      sessionIndex,
      session,
      status: 'planned',
    };
  });
  await db.scheduled.bulkAdd(rows);
  return rows.length;
}

export async function assignCustomWorkout(
  workout: CustomWorkout,
  profileId: string,
  startDate: string,
  weekdays: number[],
  weeks: number,
): Promise<number> {
  const dates = planDates(startDate, weekdays, weeks);
  const session = buildCustomSession(workout);
  const rows: ScheduledSession[] = dates.map((date) => ({
    id: uid(),
    profileId,
    date,
    title: workout.title,
    customWorkoutId: workout.id,
    session,
    status: 'planned',
  }));
  await db.scheduled.bulkAdd(rows);
  return rows.length;
}
