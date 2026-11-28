import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AssignWorkoutSheet } from '../components/AssignWorkoutSheet';
import { MeasurementSheet } from '../components/MeasurementSheet';
import { NutritionEntrySheet } from '../components/NutritionEntrySheet';
import { Sheet } from '../components/Sheet';
import {
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DumbbellIcon,
  NutritionIcon,
  PlusIcon,
  XIcon,
} from '../components/icons';
import { Badge, EmptyState } from '../components/ui';
import { db } from '../db/db';
import { formatNumber } from '../lib/calc';
import {
  addMonth,
  formatDateRu,
  fromKey,
  isTodayKey,
  monthGrid,
  monthLabel,
  toKey,
  todayKey,
  WEEKDAY_SHORT,
} from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { Measurement, ScheduledSession } from '../types';

function statusColor(status: ScheduledSession['status']): string {
  if (status === 'completed') return 'bg-good';
  if (status === 'skipped') return 'bg-muted';
  return 'bg-accent';
}

function statusBadge(status: ScheduledSession['status']) {
  if (status === 'completed') return <Badge tone="good">Выполнено</Badge>;
  if (status === 'skipped') return <Badge>Пропущено</Badge>;
  return <Badge tone="accent">Запланировано</Badge>;
}

export function CalendarPage() {
  const [month, setMonth] = useState<Date>(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignDate, setAssignDate] = useState<string>(todayKey());
  const [measurementOpen, setMeasurementOpen] = useState(false);
  const [nutritionOpen, setNutritionOpen] = useState(false);
  const [moveId, setMoveId] = useState<string | null>(null);
  const [moveDate, setMoveDate] = useState<string>('');
  const navigate = useNavigate();
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);

  const grid = useMemo(() => monthGrid(month), [month]);
  const startKey = toKey(grid[0]);
  const endKey = toKey(grid[grid.length - 1]);

  const sessions =
    useLiveQuery(
      async () =>
        activeProfileId
          ? db.scheduled
              .where('[profileId+date]')
              .between([activeProfileId, startKey], [activeProfileId, endKey], true, true)
              .toArray()
          : [],
      [activeProfileId, startKey, endKey],
    ) ?? [];

  const measurements =
    useLiveQuery(
      async () =>
        activeProfileId
          ? db.measurements
              .where('[profileId+date]')
              .between([activeProfileId, startKey], [activeProfileId, endKey], true, true)
              .toArray()
          : [],
      [activeProfileId, startKey, endKey],
    ) ?? [];

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, ScheduledSession[]>();
    for (const s of sessions) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [sessions]);

  const measurementsByDate = useMemo(() => {
    const map = new Map<string, Measurement[]>();
    for (const m of measurements) {
      const list = map.get(m.date) ?? [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [measurements]);

  const selectedSessions = selected ? sessionsByDate.get(selected) ?? [] : [];
  const selectedMeasurements = selected ? measurementsByDate.get(selected) ?? [] : [];

  function openAssign(date: string) {
    setAssignDate(date);
    setAssignOpen(true);
  }

  async function moveSession(id: string, date: string) {
    await db.scheduled.update(id, { date });
    notify('Тренировка перенесена');
    setMoveId(null);
    setSelected(date);
  }

  async function removeSession(session: ScheduledSession) {
    if (!window.confirm('Удалить эту тренировку из календаря?')) return;
    await db.scheduled.delete(session.id);
    notify('Тренировка удалена');
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Календарь</h1>
        <button
          type="button"
          className="rounded-lg px-2 py-1 text-sm font-medium text-accent"
          onClick={() => {
            const now = new Date();
            setMonth(now);
            setSelected(todayKey());
          }}
        >
          Сегодня
        </button>
      </div>

      <div className="card p-3">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            aria-label="Предыдущий месяц"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-muted"
            onClick={() => setMonth((m) => addMonth(m, -1))}
          >
            <ChevronLeftIcon />
          </button>
          <p className="text-sm font-semibold text-ink">{monthLabel(month)}</p>
          <button
            type="button"
            aria-label="Следующий месяц"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-muted"
            onClick={() => setMonth((m) => addMonth(m, 1))}
          >
            <ChevronRightIcon />
          </button>
        </div>

        <div className="mb-1 grid grid-cols-7 gap-1">
          {WEEKDAY_SHORT.map((label) => (
            <div key={label} className="py-1 text-center text-[11px] text-muted">
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {grid.map((day) => {
            const key = toKey(day);
            const inMonth = day.getMonth() === month.getMonth();
            const daySessions = sessionsByDate.get(key) ?? [];
            const dayMeasurements = measurementsByDate.get(key) ?? [];
            const today = isTodayKey(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSelected(key);
                  setMoveId(null);
                }}
                className={`relative flex min-h-[58px] flex-col rounded-xl border p-1.5 text-left transition ${
                  today ? 'border-accent' : 'border-line'
                } ${inMonth ? 'bg-surface' : 'bg-surface opacity-40'}`}
              >
                <span
                  className={`text-[11px] font-semibold ${today ? 'text-accent' : 'text-ink'}`}
                >
                  {format(day, 'd')}
                </span>
                <span className="mt-1 flex flex-wrap gap-0.5">
                  {daySessions.slice(0, 3).map((s) => (
                    <span
                      key={s.id}
                      className={`h-1.5 w-1.5 rounded-full ${statusColor(s.status)}`}
                    />
                  ))}
                  {daySessions.length > 3 && (
                    <span className="text-[9px] leading-none text-muted">
                      +{daySessions.length - 3}
                    </span>
                  )}
                </span>
                {dayMeasurements.length > 0 && (
                  <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-warn" />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> запланировано
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-good" /> выполнено
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-warn" /> замер
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => openAssign(selected ?? todayKey())}
        >
          <PlusIcon className="h-5 w-5" /> Тренировка
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setMeasurementOpen(true)}
        >
          <PlusIcon className="h-5 w-5" /> Замер
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setNutritionOpen(true)}
        >
          <NutritionIcon className="h-5 w-5" /> Приём пищи
        </button>
        <Link to="/builder" className="btn btn-ghost">
          <DumbbellIcon className="h-5 w-5" /> Своя
        </Link>
      </div>

      <p className="px-1 text-xs leading-relaxed text-muted">
        Нажмите на день, чтобы увидеть занятия, перенести или удалить тренировку, а также добавить
        замер на выбранную дату.
      </p>

      <Sheet
        open={selected !== null}
        onClose={() => {
          setSelected(null);
          setMoveId(null);
        }}
        title={selected ? formatDateRu(selected, true) : ''}
      >
        {selected && (
          <div className="space-y-3">
            {selectedSessions.length === 0 && (
              <EmptyState
                title="Тренировок нет"
                text="Назначьте занятие из готового плана или своей тренировки."
              />
            )}

            {selectedSessions.map((session) => {
              const exerciseCount = session.session?.blocks.flat().length ?? 0;
              return (
                <div key={session.id} className="card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{session.title}</p>
                      <p className="text-xs text-muted">
                        {session.session?.focus ?? 'Тренировка'}
                        {exerciseCount > 0 ? ` · ${exerciseCount} упражнений` : ''}
                      </p>
                    </div>
                    {statusBadge(session.status)}
                  </div>

                  {moveId === session.id ? (
                    <div className="mt-3 space-y-2">
                      <input
                        type="date"
                        className="input"
                        value={moveDate}
                        onChange={(e) => setMoveDate(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-primary flex-1"
                          disabled={!moveDate}
                          onClick={() => void moveSession(session.id, moveDate)}
                        >
                          Перенести
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setMoveId(null)}
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-soft flex-1"
                        onClick={() => navigate(`/session/${session.id}`)}
                      >
                        {session.status === 'completed' ? 'Открыть' : 'Начать'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => {
                          setMoveId(session.id);
                          setMoveDate(selected);
                        }}
                      >
                        Перенести
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost px-3 text-danger"
                        aria-label="Удалить тренировку"
                        onClick={() => void removeSession(session)}
                      >
                        <XIcon className="h-5 w-5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {selectedMeasurements.length > 0 && (
              <div className="card p-3">
                <p className="mb-1 flex items-center gap-1.5 text-sm font-medium text-ink">
                  <CalendarIcon className="h-4 w-4 text-warn" /> Замеры
                </p>
                {selectedMeasurements.map((m) => (
                  <p key={m.id} className="text-xs text-muted">
                    Вес {formatNumber(m.weightKg)} кг
                    {m.bodyFatPct != null ? ` · жир ${formatNumber(m.bodyFatPct)} %` : ''}
                    {m.muscleKg != null ? ` · мышцы ${formatNumber(m.muscleKg)} кг` : ''}
                  </p>
                ))}
                <Link
                  to="/more/profile"
                  onClick={() => setSelected(null)}
                  className="mt-2 inline-block text-xs font-medium text-accent"
                >
                  Профиль и история замеров →
                </Link>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openAssign(selected)}
              >
                <PlusIcon className="h-5 w-5" /> Тренировка
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setMeasurementOpen(true)}
              >
                <PlusIcon className="h-5 w-5" /> Замер
              </button>
            </div>

            <button
              type="button"
              className="btn btn-ghost w-full"
              onClick={() => setNutritionOpen(true)}
            >
              <NutritionIcon className="h-5 w-5" /> Приём пищи
            </button>

            <p className="text-xs leading-relaxed text-muted">
              Питание за день ведётся на вкладке «Питание».
            </p>
          </div>
        )}
      </Sheet>

      <AssignWorkoutSheet
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        date={assignDate}
      />

      <MeasurementSheet
        open={measurementOpen}
        onClose={() => setMeasurementOpen(false)}
        initialDate={selected ?? todayKey()}
      />

      <NutritionEntrySheet
        open={nutritionOpen}
        onClose={() => setNutritionOpen(false)}
        date={selected ?? todayKey()}
      />
    </div>
  );
}
