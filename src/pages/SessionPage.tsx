import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge } from '../components/ui';
import { CheckIcon, ChevronLeftIcon, ClockIcon, XIcon } from '../components/icons';
import { db } from '../db/db';
import { formatDateRu } from '../lib/dates';
import {
  countDoneSets,
  ensureLog,
  flattenSession,
  resolveSession,
  totalSets,
} from '../lib/session';
import { useAppStore } from '../store/useAppStore';
import type { ExerciseLog } from '../types';

interface RestState {
  remaining: number;
  total: number;
  running: boolean;
}

function formatSeconds(value: number): string {
  const m = Math.floor(value / 60);
  const s = value % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const notify = useAppStore((s) => s.notify);
  const result = useLiveQuery(
    async () => ({ value: id ? await db.scheduled.get(id) : undefined }),
    [id],
  );
  const scheduled = result?.value;

  const [log, setLog] = useState<ExerciseLog[] | null>(null);
  const [notes, setNotes] = useState('');
  const [rest, setRest] = useState<RestState | null>(null);

  const session = scheduled ? resolveSession(scheduled) : undefined;
  const exercises = useMemo(() => flattenSession(session), [session]);

  useEffect(() => {
    if (!scheduled) return;
    const resolved = resolveSession(scheduled);
    setLog(ensureLog(resolved, scheduled.log));
    setNotes(scheduled.notes ?? '');
    setRest(null);
    // Инициализация один раз при открытии записи
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduled?.id]);

  useEffect(() => {
    if (!scheduled || !log) return undefined;
    const timer = setTimeout(() => {
      void db.scheduled.update(scheduled.id, { log, notes }).catch(() => {
        notify('Не удалось сохранить лог, попробуем ещё раз');
      });
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log, notes]);

  useEffect(() => {
    if (!rest || !rest.running) return undefined;
    const interval = setInterval(() => {
      setRest((current) => {
        if (!current) return current;
        if (current.remaining <= 1) return { ...current, remaining: 0, running: false };
        return { ...current, remaining: current.remaining - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [rest?.running]);

  if (result === undefined) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-muted">
        Загрузка…
      </div>
    );
  }

  if (!scheduled) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="font-medium text-ink">Тренировка не найдена</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/calendar')}>
          В календарь
        </button>
      </div>
    );
  }

  function startRest(seconds: number) {
    if (seconds <= 0) return;
    setRest({ remaining: seconds, total: seconds, running: true });
  }

  function toggleSet(exerciseIndex: number, setIndex: number) {
    setLog((prev) => {
      if (!prev) return prev;
      const entry = prev[exerciseIndex];
      if (!entry) return prev;
      const wasDone = entry.sets[setIndex]?.done;
      const next = prev.map((item, i) =>
        i === exerciseIndex
          ? {
              ...item,
              sets: item.sets.map((set, j) =>
                j === setIndex ? { ...set, done: !set.done } : set,
              ),
            }
          : item,
      );
      if (!wasDone) {
        const exercise = exercises[exerciseIndex];
        if (exercise) startRest(exercise.restSec);
      }
      return next;
    });
  }

  function updateSet(
    exerciseIndex: number,
    setIndex: number,
    patch: { weight?: number; reps?: number },
  ) {
    setLog((prev) =>
      prev
        ? prev.map((entry, i) =>
            i === exerciseIndex
              ? {
                  ...entry,
                  sets: entry.sets.map((set, j) => (j === setIndex ? { ...set, ...patch } : set)),
                }
              : entry,
          )
        : prev,
    );
  }

  async function finish() {
    if (!log || !scheduled) return;
    await db.scheduled.update(scheduled.id, {
      log,
      notes,
      status: 'completed',
      completedAt: new Date().toISOString(),
    });
    notify('Тренировка завершена');
    navigate('/calendar');
  }

  async function skip() {
    if (!scheduled) return;
    if (!window.confirm('Отметить тренировку как пропущенную?')) return;
    await db.scheduled.update(scheduled.id, {
      ...(log ? { log } : {}),
      notes,
      status: 'skipped',
    });
    notify('Отмечено как пропущено');
    navigate('/calendar');
  }

  const doneCount = countDoneSets(log ?? undefined);
  const setsCount = totalSets(log ?? undefined);

  return (
    <div className="min-h-dvh bg-base">
      <header
        className="sticky top-0 z-30 border-b border-line bg-base"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="mx-auto flex w-full max-w-md items-center gap-2 px-4 py-2.5">
          <button
            type="button"
            onClick={() => navigate('/calendar')}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-muted"
            aria-label="Назад"
          >
            <ChevronLeftIcon />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{scheduled.title}</p>
            <p className="text-[11px] text-muted">{formatDateRu(scheduled.date, true)}</p>
          </div>
          {scheduled.status === 'completed' && <Badge tone="good">Выполнено</Badge>}
          {scheduled.status === 'skipped' && <Badge>Пропущено</Badge>}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 pb-44 pt-3">
        {session?.focus && <p className="mb-3 text-xs text-muted">{session.focus}</p>}

        <div className="space-y-3">
          {exercises.map((exercise, exerciseIndex) => {
            const entry = log?.[exerciseIndex];
            const bodyweight = exercise.load === 'bodyweight';
            return (
              <div key={`${exercise.name}-${exerciseIndex}`} className="card p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-ink">{exercise.name}</p>
                  <p className="shrink-0 text-xs font-semibold text-accent">
                    {exercise.sets}×{exercise.reps}
                  </p>
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted">
                  <ClockIcon className="h-3 w-3" /> отдых {exercise.restSec} с
                  {exercise.alternative ? ` · замена: ${exercise.alternative}` : ''}
                </p>
                {exercise.weightNote && (
                  <p className="mt-0.5 text-[11px] text-muted">{exercise.weightNote}</p>
                )}

                <div className="mt-2 space-y-1.5">
                  <div className="grid grid-cols-[30px_1fr_1fr_44px] gap-2 text-[10px] uppercase tracking-wide text-muted">
                    <span>№</span>
                    <span className="text-center">{bodyweight ? '—' : 'вес, кг'}</span>
                    <span className="text-center">повт.</span>
                    <span className="text-center">ок</span>
                  </div>
                  {(entry?.sets ?? []).map((set, setIndex) => (
                    <div
                      key={setIndex}
                      className="grid grid-cols-[30px_1fr_1fr_44px] items-center gap-2"
                    >
                      <span className="text-xs text-muted">{setIndex + 1}</span>
                      {bodyweight ? (
                        <span className="text-center text-xs text-muted">свой вес</span>
                      ) : (
                        <input
                          type="number"
                          inputMode="decimal"
                          className="input px-2 py-1.5 text-center"
                          value={set.weight || ''}
                          placeholder="0"
                          onChange={(e) =>
                            updateSet(exerciseIndex, setIndex, {
                              weight: Number(e.target.value) || 0,
                            })
                          }
                        />
                      )}
                      <input
                        type="number"
                        inputMode="numeric"
                        className="input px-2 py-1.5 text-center"
                        value={set.reps || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateSet(exerciseIndex, setIndex, {
                            reps: Number(e.target.value) || 0,
                          })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => toggleSet(exerciseIndex, setIndex)}
                        aria-label="Отметить подход выполненным"
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                          set.done
                            ? 'border-accent bg-accent text-accent-ink'
                            : 'border-line bg-surface text-muted'
                        }`}
                      >
                        <CheckIcon className="h-5 w-5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {session?.notes && (
          <p className="mt-3 rounded-xl bg-card px-3 py-2.5 text-xs leading-relaxed text-muted">
            {session.notes}
          </p>
        )}

        <label className="mt-3 block">
          <span className="label">Заметки к тренировке</span>
          <textarea
            className="input min-h-[80px] resize-y"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Самочувствие, рабочие веса, что заменить в следующий раз"
          />
        </label>

        {scheduled.status !== 'skipped' && (
          <button
            type="button"
            className="mt-4 w-full text-center text-xs text-muted underline underline-offset-2"
            onClick={() => void skip()}
          >
            Отметить как пропущенную
          </button>
        )}
      </main>

      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface"
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto w-full max-w-md px-4 pt-2.5">
          {rest && (
            <div className="mb-2 flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2">
              <ClockIcon className={`h-5 w-5 ${rest.running ? 'text-accent' : 'text-muted'}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-muted">Отдых</p>
                <p className="text-lg font-semibold leading-tight text-ink">
                  {formatSeconds(rest.remaining)}
                </p>
              </div>
              <button
                type="button"
                className="chip border border-line bg-surface text-ink"
                onClick={() =>
                  setRest((r) => (r ? { ...r, remaining: r.remaining + 15, total: r.total + 15 } : r))
                }
              >
                +15 с
              </button>
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-muted"
                aria-label="Скрыть таймер"
                onClick={() => setRest(null)}
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
          )}
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">Подходы</p>
              <p className="text-sm font-semibold text-ink">
                {doneCount} / {setsCount}
              </p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => void finish()}>
              {scheduled.status === 'completed' ? 'Сохранить и закрыть' : 'Завершить'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
