import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScheduleSheet } from '../components/ScheduleSheet';
import { DumbbellIcon, PlusIcon, TrashIcon } from '../components/icons';
import { Badge, EmptyState, Segmented } from '../components/ui';
import { getCategory } from '../data/categories';
import { PLANS } from '../data/plans';
import { db } from '../db/db';
import { todayKey } from '../lib/dates';
import { assignCustomWorkout } from '../lib/scheduling';
import { useAppStore } from '../store/useAppStore';
import type { CustomWorkout, PlanTemplate } from '../types';

type Tab = 'library' | 'custom';
type AudienceFilter = 'mine' | 'all';
type LevelFilter = 'all' | 'beginner' | 'intermediate';

function levelLabel(level: PlanTemplate['level']): string {
  return level === 'beginner' ? 'новичок' : 'средний';
}

export function PlansPage() {
  const [tab, setTab] = useState<Tab>('library');
  const [audience, setAudience] = useState<AudienceFilter>('mine');
  const [level, setLevel] = useState<LevelFilter>('all');
  const [assignWorkout, setAssignWorkout] = useState<CustomWorkout | null>(null);
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);

  const profile = useLiveQuery(
    async () => (activeProfileId ? db.profiles.get(activeProfileId) : undefined),
    [activeProfileId],
  );

  const customWorkouts =
    useLiveQuery(
      async () => {
        if (!activeProfileId) return [];
        const list = await db.customWorkouts
          .where('profileId')
          .equals(activeProfileId)
          .sortBy('createdAt');
        return list.reverse();
      },
      [activeProfileId],
    ) ?? [];

  const plans = useMemo(() => {
    let list = PLANS;
    if (audience === 'mine' && profile) {
      list = list.filter((p) => p.audience === 'both' || p.audience === profile.sex);
    }
    if (level !== 'all') list = list.filter((p) => p.level === level);
    return list;
  }, [audience, level, profile]);

  async function removeCustom(workout: CustomWorkout) {
    if (!window.confirm(`Удалить шаблон «${workout.title}»? Записи в календаре останутся.`)) {
      return;
    }
    await db.customWorkouts.delete(workout.id);
    notify('Шаблон удалён');
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Планы</h1>

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'library', label: 'Библиотека' },
          { value: 'custom', label: 'Мои' },
        ]}
      />

      {tab === 'library' && (
        <div className="space-y-3">
          <Segmented<AudienceFilter>
            value={audience}
            onChange={setAudience}
            options={[
              { value: 'mine', label: 'Для меня' },
              { value: 'all', label: 'Все' },
            ]}
          />
          <div className="flex gap-1.5">
            {(
              [
                { value: 'all', label: 'Любой уровень' },
                { value: 'beginner', label: 'Новичок' },
                { value: 'intermediate', label: 'Средний' },
              ] as { value: LevelFilter; label: string }[]
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setLevel(option.value)}
                className={`chip border ${
                  level === option.value
                    ? 'border-accent bg-accentSoft text-accent'
                    : 'border-line bg-surface text-muted'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {plans.length === 0 && (
            <EmptyState title="Планов не найдено" text="Попробуйте изменить фильтры." />
          )}

          {plans.map((plan) => (
            <Link
              key={plan.id}
              to={`/plans/${plan.id}`}
              className="card block p-4 transition active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{plan.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{plan.goal}</p>
                </div>
                <DumbbellIcon className="h-6 w-6 shrink-0 text-accent" />
              </div>
              <p className="mt-2 line-clamp-3 text-sm text-muted">{plan.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="accent">{plan.daysPerWeek} дн/нед</Badge>
                <Badge>{levelLabel(plan.level)}</Badge>
                <Badge>{plan.sessions.length} занятия</Badge>
                <Badge>блок 4 недели</Badge>
              </div>
            </Link>
          ))}
        </div>
      )}

      {tab === 'custom' && (
        <div className="space-y-3">
          <Link to="/builder" className="btn btn-primary w-full">
            <PlusIcon className="h-5 w-5" /> Своя тренировка
          </Link>

          {customWorkouts.length === 0 && (
            <EmptyState
              title="Своих тренировок пока нет"
              text="Выберите мышечную категорию — приложение предложит упражнения с учётом пола профиля."
            />
          )}

          {customWorkouts.map((workout) => (
            <div key={workout.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{workout.title}</p>
                  <p className="text-xs text-muted">
                    {getCategory(workout.category)?.title ?? 'Своя тренировка'}
                  </p>
                </div>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-danger"
                  aria-label="Удалить шаблон"
                  onClick={() => void removeCustom(workout)}
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-sm text-muted">
                {workout.exercises.length} упражнений
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="btn btn-soft flex-1"
                  onClick={() => setAssignWorkout(workout)}
                >
                  В календарь
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ScheduleSheet
        open={assignWorkout !== null}
        onClose={() => setAssignWorkout(null)}
        title={assignWorkout ? `Назначить: ${assignWorkout.title}` : 'Назначить тренировку'}
        defaultWeekdays={[]}
        defaultStart={todayKey()}
        confirmLabel="Добавить в календарь"
        onConfirm={async ({ startDate, weekdays, weeks }) => {
          if (!assignWorkout || !activeProfileId) return;
          const count = await assignCustomWorkout(
            assignWorkout,
            activeProfileId,
            startDate,
            weekdays,
            weeks,
          );
          notify(`Создано занятий: ${count}`);
        }}
      />
    </div>
  );
}
