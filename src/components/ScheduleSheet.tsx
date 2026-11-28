import { useEffect, useState } from 'react';
import { todayKey, WEEKDAY_SHORT } from '../lib/dates';
import { Sheet } from './Sheet';

export interface ScheduleOptions {
  startDate: string;
  weekdays: number[];
  weeks: number;
}

export function ScheduleSheet({
  open,
  onClose,
  title,
  defaultWeekdays,
  defaultStart,
  weeksDefault = 4,
  confirmLabel = 'Добавить в календарь',
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  defaultWeekdays: number[];
  defaultStart?: string;
  weeksDefault?: number;
  confirmLabel?: string;
  onConfirm: (options: ScheduleOptions) => Promise<void> | void;
}) {
  const [startDate, setStartDate] = useState(defaultStart ?? todayKey());
  const [weekdays, setWeekdays] = useState<number[]>(defaultWeekdays);
  const [weeks, setWeeks] = useState(weeksDefault);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStartDate(defaultStart ?? todayKey());
    setWeekdays(defaultWeekdays);
    setWeeks(weeksDefault);
    setBusy(false);
    // Сброс при каждом открытии
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function toggleDay(day: number) {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  }

  async function confirm() {
    if (weekdays.length === 0) return;
    setBusy(true);
    try {
      await onConfirm({ startDate, weekdays, weeks });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <label className="block">
          <span className="label">Дата старта</span>
          <input
            type="date"
            className="input"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </label>

        <div>
          <span className="label">Дни недели</span>
          <div className="flex gap-1.5">
            {WEEKDAY_SHORT.map((label, i) => {
              const day = i + 1;
              const active = weekdays.includes(day);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`flex h-11 flex-1 items-center justify-center rounded-xl border text-sm font-medium transition ${
                    active
                      ? 'border-accent bg-accentSoft text-accent'
                      : 'border-line bg-surface text-muted'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-muted">
            Первое занятие — в ближайший выбранный день начиная с даты старта.
          </p>
        </div>

        <div>
          <span className="label">Сколько недель</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setWeeks((w) => Math.max(1, w - 1))}
              className="btn btn-ghost w-12 px-0 text-lg"
              aria-label="Меньше недель"
            >
              −
            </button>
            <div className="flex-1 text-center">
              <span className="text-xl font-semibold text-ink">{weeks}</span>
              <span className="ml-1.5 text-sm text-muted">
                {weeks === 1 ? 'неделя' : weeks < 5 ? 'недели' : 'недель'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setWeeks((w) => Math.min(12, w + 1))}
              className="btn btn-ghost w-12 px-0 text-lg"
              aria-label="Больше недель"
            >
              +
            </button>
          </div>
        </div>

        <p className="rounded-xl bg-card px-3 py-2.5 text-xs text-muted">
          Будет создано занятий: <span className="font-semibold text-ink">{weekdays.length * weeks}</span>
        </p>

        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={busy || weekdays.length === 0}
          onClick={() => void confirm()}
        >
          {busy ? 'Сохраняем…' : confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
