import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScheduleSheet } from '../components/ScheduleSheet';
import { CheckIcon, ChevronLeftIcon, PlusIcon, XIcon } from '../components/icons';
import { Badge, EmptyState } from '../components/ui';
import {
  alternativesFor,
  categoriesForSex,
  getCategory,
  recommendedFor,
} from '../data/categories';
import {
  machinesForCategory,
  parseMachineVariants,
  type MachineVariant,
} from '../data/machines';
import { db } from '../db/db';
import { isoNow, todayKey } from '../lib/dates';
import { uid } from '../lib/id';
import { assignCustomWorkout } from '../lib/scheduling';
import { useAppStore } from '../store/useAppStore';
import type {
  CustomExercise,
  CustomWorkout,
  ExerciseLoadType,
  Machine,
  RecommendedExercise,
  Sex,
} from '../types';

type Step = 1 | 2 | 3;

const TYPE_LABEL: Record<ExerciseLoadType, string> = {
  free: 'СВ',
  bodyweight: 'ТВ',
  machine: 'ТР',
};

const TYPE_TITLE: Record<ExerciseLoadType, string> = {
  free: 'свободный вес',
  bodyweight: 'собственный вес',
  machine: 'тренажёр',
};

function typeTone(type: ExerciseLoadType): 'accent' | 'good' | 'warn' {
  if (type === 'free') return 'accent';
  if (type === 'bodyweight') return 'good';
  return 'warn';
}

export function BuilderPage() {
  const navigate = useNavigate();
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const hiddenMachines = useAppStore((s) => s.hiddenMachines);
  const notify = useAppStore((s) => s.notify);

  const [step, setStep] = useState<Step>(1);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [items, setItems] = useState<CustomExercise[]>([]);
  const [title, setTitle] = useState('');
  const [showMachines, setShowMachines] = useState(false);
  const [savedWorkout, setSavedWorkout] = useState<CustomWorkout | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const profile = useLiveQuery(
    async () => (activeProfileId ? db.profiles.get(activeProfileId) : undefined),
    [activeProfileId],
  );
  const sex: Sex = profile?.sex ?? 'male';

  const categories = useMemo(() => categoriesForSex(sex), [sex]);
  const category = getCategory(categoryId ?? undefined);
  const recommended = category ? recommendedFor(category, sex) : [];
  const alternatives = category ? alternativesFor(category, sex) : [];
  const machines = category ? machinesForCategory(category.muscles, hiddenMachines) : [];

  useEffect(() => {
    setStep(1);
    setCategoryId(null);
    setItems([]);
    setTitle('');
    setShowMachines(false);
  }, [sex]);

  function isAdded(name: string): boolean {
    return items.some((item) => item.name === name);
  }

  function toggleRecommended(item: RecommendedExercise) {
    setItems((prev) =>
      prev.some((e) => e.name === item.name)
        ? prev.filter((e) => e.name !== item.name)
        : [
            ...prev,
            {
              name: item.name,
              type: item.type,
              sets: item.sets,
              reps: item.reps,
              restSec: item.restSec,
              group: item.group,
            },
          ],
    );
  }

  function toggleMachine(machine: Machine, variant: MachineVariant) {
    const name = variant.label ? `${machine.name} · ${variant.label}` : machine.name;
    setItems((prev) =>
      prev.some((e) => e.name === name)
        ? prev.filter((e) => e.name !== name)
        : [
            ...prev,
            {
              name,
              type: 'machine',
              sets: variant.sets,
              reps: variant.reps,
              restSec: 90,
              group: category?.muscles[0] ?? '',
              weightNote: variant.note,
            },
          ],
    );
  }

  function updateItem(index: number, patch: Partial<CustomExercise>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function save() {
    if (!activeProfileId || !categoryId || items.length === 0) return;
    const workout: CustomWorkout = {
      id: uid(),
      profileId: activeProfileId,
      title: title.trim() || category?.title || 'Своя тренировка',
      category: categoryId,
      exercises: items,
      createdAt: isoNow(),
    };
    await db.customWorkouts.add(workout);
    setSavedWorkout(workout);
    setScheduleOpen(true);
  }

  if (!profile) {
    return <EmptyState title="Профиль не выбран" text="Выберите активный профиль в шапке." />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-muted"
          aria-label="Назад"
          onClick={() => {
            if (step === 1) navigate('/plans');
            else if (step === 2) setStep(1);
            else setStep(2);
          }}
        >
          <ChevronLeftIcon className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold">Своя тренировка</h1>
          <p className="text-xs text-muted">
            Шаг {step} из 3 · {sex === 'male' ? 'рекомендации для мужчин' : 'рекомендации для женщин'}
          </p>
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-2">
          <p className="text-sm text-muted">Выберите мышечную категорию:</p>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategoryId(c.id);
                setStep(2);
                setItems([]);
                setTitle(c.title);
                setShowMachines(false);
              }}
              className="card flex w-full items-center justify-between gap-2 p-3.5 text-left"
            >
              <span className="text-sm font-medium text-ink">{c.title}</span>
              <PlusIcon className="h-5 w-5 shrink-0 text-accent" />
            </button>
          ))}
        </div>
      )}

      {step === 2 && category && (
        <div className="space-y-4">
          <div>
            <h2 className="text-base font-semibold">{category.title}</h2>
            <p className="text-xs text-muted">
              Добавьте упражнения тапом. Подходы и повторения можно изменить на следующем шаге.
            </p>
          </div>

          <div className="space-y-2">
            {recommended.map((item) => {
              const added = isAdded(item.name);
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => toggleRecommended(item)}
                  className={`card flex w-full items-start gap-3 p-3 text-left ${
                    added ? 'border-accent' : ''
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">{item.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge tone={typeTone(item.type)}>{TYPE_LABEL[item.type]}</Badge>
                      <span className="text-[11px] text-muted">
                        {item.sets}×{item.reps} · отдых {item.restSec} с
                      </span>
                    </span>
                  </span>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      added ? 'bg-accent text-accent-ink' : 'bg-surface text-accent'
                    }`}
                  >
                    {added ? <CheckIcon className="h-4 w-4" /> : <PlusIcon className="h-4 w-4" />}
                  </span>
                </button>
              );
            })}
          </div>

          {alternatives.length > 0 && (
            <p className="rounded-xl bg-card px-3 py-2.5 text-xs leading-relaxed text-muted">
              <span className="font-medium text-ink">Тренажёрные альтернативы: </span>
              {alternatives.join(', ')}
            </p>
          )}

          <button
            type="button"
            onClick={() => setShowMachines((v) => !v)}
            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left ${
              showMachines ? 'border-accent bg-accentSoft' : 'border-line bg-surface'
            }`}
          >
            <span>
              <span className="block text-sm font-medium text-ink">Тренажёры зала</span>
              <span className="block text-xs text-muted">
                Каталог DDX, отфильтрован по категории
              </span>
            </span>
            <span
              className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition ${
                showMachines ? 'bg-accent' : 'bg-line'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-white transition ${
                  showMachines ? 'translate-x-4' : ''
                }`}
              />
            </span>
          </button>

          {showMachines && (
            <div className="space-y-2">
              {machines.length === 0 && (
                <p className="text-xs text-muted">
                  Нет доступных тренажёров для этой категории. Проверьте «Состав зала» в
                  настройках.
                </p>
              )}
              {machines.map((machine) => {
                const variants = parseMachineVariants(
                  sex === 'male' ? machine.exercisesM : machine.exercisesF,
                );
                return (
                  <div key={machine.id} className="card p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-ink">{machine.name}</p>
                      {machine.optional && <Badge>опционально</Badge>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {variants.map((variant, index) => {
                        const name = variant.label
                          ? `${machine.name} · ${variant.label}`
                          : machine.name;
                        const added = isAdded(name);
                        return (
                          <button
                            key={`${machine.id}-${index}`}
                            type="button"
                            onClick={() => toggleMachine(machine, variant)}
                            className={`chip border ${
                              added
                                ? 'border-accent bg-accentSoft text-accent'
                                : 'border-line bg-surface text-ink'
                            }`}
                          >
                            {variant.label ? `${variant.label} · ` : ''}
                            {variant.sets}×{variant.reps}
                            {added ? ' ✓' : ' +'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
              Назад
            </button>
            <button
              type="button"
              className="btn btn-primary flex-1"
              disabled={items.length === 0}
              onClick={() => {
                if (!title.trim()) setTitle(category.title);
                setStep(3);
              }}
            >
              Далее · {items.length}
            </button>
          </div>
        </div>
      )}

      {step === 3 && category && (
        <div className="space-y-4">
          <label className="block">
            <span className="label">Название тренировки</span>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={category.title}
            />
          </label>

          <div className="space-y-2">
            {items.map((item, index) => (
              <div key={item.name} className="card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{item.name}</p>
                    <p className="text-[11px] text-muted">{TYPE_TITLE[item.type]}</p>
                  </div>
                  <button
                    type="button"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-danger"
                    aria-label="Убрать упражнение"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                  >
                    <XIcon className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-muted">Подходы</span>
                    <input
                      type="number"
                      min={1}
                      className="input px-2 py-1.5 text-center"
                      value={item.sets}
                      onChange={(e) =>
                        updateItem(index, { sets: Math.max(1, Number(e.target.value) || 1) })
                      }
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-muted">Повторения</span>
                    <input
                      className="input px-2 py-1.5 text-center"
                      value={item.reps}
                      onChange={(e) => updateItem(index, { reps: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-muted">Отдых, с</span>
                    <input
                      type="number"
                      min={0}
                      className="input px-2 py-1.5 text-center"
                      value={item.restSec}
                      onChange={(e) =>
                        updateItem(index, { restSec: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(2)}>
              Назад
            </button>
            <button
              type="button"
              className="btn btn-primary flex-1"
              disabled={items.length === 0}
              onClick={() => void save()}
            >
              Сохранить и назначить
            </button>
          </div>
        </div>
      )}

      <ScheduleSheet
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title={savedWorkout ? `Назначить: ${savedWorkout.title}` : 'Назначить тренировку'}
        defaultWeekdays={[]}
        defaultStart={todayKey()}
        confirmLabel="Добавить в календарь"
        onConfirm={async ({ startDate, weekdays, weeks }) => {
          if (!savedWorkout || !activeProfileId) return;
          const count = await assignCustomWorkout(
            savedWorkout,
            activeProfileId,
            startDate,
            weekdays,
            weeks,
          );
          notify(`Создано занятий: ${count}`);
          navigate('/calendar');
        }}
      />
    </div>
  );
}
