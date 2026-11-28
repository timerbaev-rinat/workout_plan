import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ScheduleSheet } from '../components/ScheduleSheet';
import { ArrowRightIcon, ChevronLeftIcon, ClockIcon } from '../components/icons';
import { Badge, EmptyState } from '../components/ui';
import { getPlan } from '../data/plans';
import { todayKey, weekdayShort } from '../lib/dates';
import { assignPlan } from '../lib/scheduling';
import { useAppStore } from '../store/useAppStore';

export function PlanDetailPage() {
  const { planId } = useParams<{ planId: string }>();
  const plan = getPlan(planId);
  const navigate = useNavigate();
  const [startOpen, setStartOpen] = useState(false);
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);

  if (!plan) {
    return (
      <div className="space-y-3">
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/plans')}>
          <ChevronLeftIcon className="h-5 w-5" /> К планам
        </button>
        <EmptyState title="План не найден" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="flex items-center gap-1 text-sm text-muted"
        onClick={() => navigate('/plans')}
      >
        <ChevronLeftIcon className="h-4 w-4" /> Планы
      </button>

      <div>
        <h1 className="text-xl font-semibold">{plan.title}</h1>
        <p className="mt-1 text-sm text-muted">{plan.goal}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone="accent">{plan.daysPerWeek} дн/нед</Badge>
          <Badge>{plan.level === 'beginner' ? 'новичок' : 'средний'}</Badge>
          <Badge>блок 4 недели</Badge>
          <Badge>
            {plan.schedule.map((d) => weekdayShort(d)).join(' · ')}
          </Badge>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-muted">{plan.description}</p>

      <button type="button" className="btn btn-primary w-full" onClick={() => setStartOpen(true)}>
        Начать план <ArrowRightIcon className="h-5 w-5" />
      </button>

      <section className="space-y-3">
        <h2 className="section-title">Занятия</h2>
        {plan.sessions.map((session, index) => (
          <div key={`${plan.id}-${index}`} className="card p-4">
            <p className="font-medium text-ink">{session.title}</p>
            <p className="text-xs text-muted">{session.focus}</p>
            <div className="mt-3 space-y-2.5">
              {session.blocks.map((block, blockIndex) =>
                block.map((exercise) => (
                  <div key={`${index}-${blockIndex}-${exercise.name}`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm text-ink">{exercise.name}</p>
                      <p className="shrink-0 text-xs font-medium text-accent">
                        {exercise.sets}×{exercise.reps}
                      </p>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                      <ClockIcon className="h-3 w-3" /> отдых {exercise.restSec} с
                      {exercise.alternative ? ` · замена: ${exercise.alternative}` : ''}
                    </p>
                    {exercise.weightNote && (
                      <p className="mt-0.5 text-[11px] text-muted">{exercise.weightNote}</p>
                    )}
                  </div>
                )),
              )}
            </div>
            {session.notes && (
              <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-xs leading-relaxed text-muted">
                {session.notes}
              </p>
            )}
          </div>
        ))}
      </section>

      {plan.rules && plan.rules.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-2 text-sm font-semibold text-ink">Правила блока</h2>
          <ul className="space-y-1.5">
            {plan.rules.map((rule) => (
              <li key={rule} className="flex gap-2 text-xs leading-relaxed text-muted">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                {rule}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link to="/plans" className="btn btn-ghost w-full">
        Все планы
      </Link>

      <ScheduleSheet
        open={startOpen}
        onClose={() => setStartOpen(false)}
        title={`Начать план «${plan.title}»`}
        defaultWeekdays={plan.schedule}
        defaultStart={todayKey()}
        weeksDefault={4}
        confirmLabel="Создать расписание"
        onConfirm={async ({ startDate, weekdays, weeks }) => {
          if (!activeProfileId) return;
          const count = await assignPlan(plan, activeProfileId, startDate, weekdays, weeks);
          notify(`Создано занятий: ${count}`);
          navigate('/calendar');
        }}
      />
    </div>
  );
}
