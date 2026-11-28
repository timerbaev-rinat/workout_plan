import Dexie, { type Table } from 'dexie';
import type {
  CustomWorkout,
  Measurement,
  NutritionEntry,
  NutritionTarget,
  Profile,
  RecurrenceRule,
  ScheduledSession,
  Settings,
} from '../types';

export class WorkoutDatabase extends Dexie {
  profiles!: Table<Profile, string>;
  measurements!: Table<Measurement, string>;
  scheduled!: Table<ScheduledSession, string>;
  recurrence!: Table<RecurrenceRule, string>;
  nutrition!: Table<NutritionEntry, string>;
  targets!: Table<NutritionTarget, string>;
  customWorkouts!: Table<CustomWorkout, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super('workout-app');
    this.version(1).stores({
      profiles: 'id, name, createdAt',
      measurements: 'id, profileId, date, [profileId+date]',
      scheduled: 'id, profileId, date, [profileId+date], sourcePlanId, customWorkoutId',
      recurrence: 'id, profileId, planId',
      nutrition: 'id, profileId, date, [profileId+date]',
      targets: 'profileId',
      customWorkouts: 'id, profileId, category, createdAt',
      settings: 'key',
    });
  }
}

export const db = new WorkoutDatabase();
