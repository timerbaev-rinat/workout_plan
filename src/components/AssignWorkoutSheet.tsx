import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PLANS } from '../data/plans';
import { db } from '../db/db';
import { getCategory } from '../data/categories';
import { formatDateRu } from '../lib/dates';
import { uid } from '../lib/id';
import { buildCustomSession } from '../lib/session';
import { useAppStore } from '../store/useAppStore';
import type { CustomWorkout, PlanTemplate } from '../types';
import { DumbbellIcon, PlusIcon } from './icons';
import { Sheet } from './Sheet';
import { EmptyState, Segmented } from './ui';

type Tab = 'plans' | 'custom';

export function AssignWorkoutSheet({
  open,
  onClose,
  date,
  onAssigned,
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  onAssigned?: () => void;
}) {
  const [tab, setTab] = useState<Tab>('plans');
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

  const plans = profile
    ? PLANS.filter((p) => p.audience === 'both' || p.audience === profile.sex)
    : PLANS;

  async function addPlanSession(plan: PlanTemplate, sessionIndex: number) {
    if (!activeProfileId) return;
    const session = plan.sessions[sessionIndex];
    const duplicate = await db.scheduled
      .where('[profileId+date]')
      .equals([activeProfileId, date])
      .filter((s) => s.sourcePlanId === plan.id && s.sessionIndex === sessionIndex)
      .count();
    if (duplicate > 0) {
      notify('Это занятие уже стоит на выбранную дату');
      return;
    }
    await db.scheduled.add({
      id: uid(),
      profileId: activeProfileId,
      date,
      title: session.title,
      sourcePlanId: plan.id,
      sessionIndex,
      session,
      status: 'planned',
    });
    notify('Тренировка назначена');
    onAssigned?.();
    onClose();
  }

  async function addCustom(workout: CustomWorkout) {
    if (!activeProfileId) return;
    await db.scheduled.add({
      id: uid(),
      profileId: activeProfileId,
      date,
      title: workout.title,
      customWorkoutId: workout.id,
      session: buildCustomSession(workout),
      status: 'planned',
    });
    notify('Тренировка назначена');
    onAssigned?.();
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Тренировка на ${formatDateRu(date)}`}>
      <div className="space-y-4">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'plans', label: 'Готовые планы' },
            { value: 'custom', label: 'Мои' },
          ]}
        />

        {tab === 'plans' && (
          <div className="space-y-4">
            {plans.map((plan) => (
              <div key={plan.id} className="card overflow-hidden">
                <div className="border-b border-line px-3 py-2.5">
                  <p className="font-medium text-ink">{plan.title}</p>
                  <p className="text-xs text-muted">
                    {plan.daysPerWeek} дн/нед · {plan.level === 'beginner' ? 'новичок' : 'средний'}
                  </p>
                </div>
                <div className="divide-y divide-line">
                  {plan.sessions.map((session, index) => (
                    <button
                      key={`${plan.id}-${index}`}
                      type="button"
                      onClick={() => void addPlanSession(plan, index)}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-card"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">
                          {session.title}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {session.focus} · {session.blocks.flat().length} упражнений
                        </span>
                      </span>
                      <PlusIcon className="h-5 w-5 shrink-0 text-accent" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'custom' && (
          <div className="space-y-3">
            {customWorkouts.length === 0 && (
              <EmptyState
                title="Своих тренировок пока нет"
                text="Соберите занятие из рекомендованных упражнений по мышечной категории."
                action={
                  <Link to="/builder" onClick={onClose} className="btn btn-primary">
                    Своя тренировка
                  </Link>
                }
              />
            )}
            {customWorkouts.map((workout) => (
              <button
                key={workout.id}
                type="button"
                onClick={() => void addCustom(workout)}
                className="card flex w-full items-center gap-3 p-3 text-left"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentSoft text-accent">
                  <DumbbellIcon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">
                    {workout.title}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {getCategory(workout.category)?.title ?? 'Своя тренировка'} ·{' '}
                    {workout.exercises.length} упражнений
                  </span>
                </span>
                <PlusIcon className="h-5 w-5 shrink-0 text-accent" />
              </button>
            ))}
            <Link to="/builder" onClick={onClose} className="btn btn-ghost w-full">
              <PlusIcon className="h-5 w-5" /> Собрать новую
            </Link>
          </div>
        )}
      </div>
    </Sheet>
  );
}
