import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { bmi, leanMass } from '../lib/calc';
import { todayKey } from '../lib/dates';
import { saveErrorMessage, withRetry } from '../lib/errors';
import { uid } from '../lib/id';
import { useAppStore } from '../store/useAppStore';
import type { Measurement } from '../types';
import { Field } from './ui';
import { Sheet } from './Sheet';

type FormKey =
  | 'date'
  | 'weightKg'
  | 'bodyFatPct'
  | 'muscleKg'
  | 'waterL'
  | 'proteinKg'
  | 'mineralsKg'
  | 'visceralFat'
  | 'bmi'
  | 'leanMassKg'
  | 'bmrKcal'
  | 'waist'
  | 'hips'
  | 'chest'
  | 'arm'
  | 'thigh'
  | 'note';

type FormState = Record<FormKey, string>;

function emptyForm(date: string): FormState {
  return {
    date,
    weightKg: '',
    bodyFatPct: '',
    muscleKg: '',
    waterL: '',
    proteinKg: '',
    mineralsKg: '',
    visceralFat: '',
    bmi: '',
    leanMassKg: '',
    bmrKcal: '',
    waist: '',
    hips: '',
    chest: '',
    arm: '',
    thigh: '',
    note: '',
  };
}

function measurementToForm(measurement: Measurement): FormState {
  const text = (value?: number | null): string =>
    value == null || Number.isNaN(value) ? '' : String(value);
  return {
    date: measurement.date,
    weightKg: text(measurement.weightKg),
    bodyFatPct: text(measurement.bodyFatPct),
    muscleKg: text(measurement.muscleKg),
    waterL: text(measurement.waterL),
    proteinKg: text(measurement.proteinKg),
    mineralsKg: text(measurement.mineralsKg),
    visceralFat: text(measurement.visceralFat),
    bmi: text(measurement.bmi),
    leanMassKg: text(measurement.leanMassKg),
    bmrKcal: text(measurement.bmrKcal),
    waist: text(measurement.circumferences?.waist),
    hips: text(measurement.circumferences?.hips),
    chest: text(measurement.circumferences?.chest),
    arm: text(measurement.circumferences?.arm),
    thigh: text(measurement.circumferences?.thigh),
    note: measurement.note ?? '',
  };
}

function parseNum(value: string): number | undefined {
  const normalized = value.trim().replace(',', '.');
  if (normalized === '') return undefined;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : undefined;
}

export function MeasurementSheet({
  open,
  onClose,
  initialDate,
  measurement,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initialDate?: string;
  measurement?: Measurement;
  onSaved?: () => void;
}) {
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);
  const profile = useLiveQuery(
    async () => (activeProfileId ? db.profiles.get(activeProfileId) : undefined),
    [activeProfileId],
  );
  const [form, setForm] = useState<FormState>(() => emptyForm(initialDate ?? todayKey()));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(measurement ? measurementToForm(measurement) : emptyForm(initialDate ?? todayKey()));
    // Сбрасываем форму при открытии или смене редактируемой записи
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, measurement?.id, initialDate]);

  function update(key: FormKey, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    if (!activeProfileId) return;
    const weight = parseNum(form.weightKg);
    if (weight == null || weight <= 0) {
      notify('Укажите вес в килограммах');
      return;
    }
    if (!form.date) {
      notify('Укажите дату замера');
      return;
    }

    setSaving(true);
    try {
      const bodyFat = parseNum(form.bodyFatPct);
      const circumference = {
        waist: parseNum(form.waist),
        hips: parseNum(form.hips),
        chest: parseNum(form.chest),
        arm: parseNum(form.arm),
        thigh: parseNum(form.thigh),
      };
      const hasCircumferences = Object.values(circumference).some((v) => v != null);

      const existing = await db.measurements
        .where('[profileId+date]')
        .equals([activeProfileId, form.date])
        .first();

      const targetId = measurement?.id ?? existing?.id ?? uid();
      const payload: Measurement = {
        id: targetId,
        profileId: activeProfileId,
        date: form.date,
        weightKg: weight,
        bodyFatPct: bodyFat,
        muscleKg: parseNum(form.muscleKg),
        waterL: parseNum(form.waterL),
        proteinKg: parseNum(form.proteinKg),
        mineralsKg: parseNum(form.mineralsKg),
        visceralFat: parseNum(form.visceralFat),
        bmi: parseNum(form.bmi) ?? bmi(weight, profile?.heightCm) ?? undefined,
        leanMassKg: parseNum(form.leanMassKg) ?? leanMass(weight, bodyFat) ?? undefined,
        bmrKcal: parseNum(form.bmrKcal),
        ...(hasCircumferences ? { circumferences: circumference } : {}),
        source: 'analyzer',
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      };

      await withRetry(() => db.measurements.put(payload));

      // Если дата изменена и на новую дату уже была запись — убираем дубль.
      if (existing && measurement && existing.id !== measurement.id) {
        await withRetry(() => db.measurements.delete(existing!.id));
      }

      notify(
        measurement
          ? 'Замер обновлён'
          : existing
            ? 'Замер за эту дату обновлён'
            : 'Замер сохранён',
      );
      onSaved?.();
      onClose();
    } catch (error) {
      console.error('Не удалось сохранить замер', error);
      notify(saveErrorMessage(error, 'Не удалось сохранить замер, попробуйте ещё раз'));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!measurement) return;
    if (!window.confirm('Удалить этот замер? Действие нельзя отменить.')) return;
    try {
      await withRetry(() => db.measurements.delete(measurement!.id));
      notify('Замер удалён');
      onSaved?.();
      onClose();
    } catch (error) {
      console.error('Не удалось удалить замер', error);
      notify(saveErrorMessage(error, 'Не удалось удалить замер'));
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={measurement ? 'Изменить замер' : 'Новый замер'}>
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-muted">
          Внесите значения с распечатки анализатора состава тела. ИМТ и безжировую массу можно
          оставить пустыми — приложение рассчитает их по весу и росту.
        </p>

        <Field label="Дата замера">
          <input
            type="date"
            className="input"
            value={form.date}
            onChange={(e) => update('date', e.target.value)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Вес, кг">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              className="input"
              placeholder="0"
              value={form.weightKg}
              onChange={(e) => update('weightKg', e.target.value)}
            />
          </Field>
          <Field label="Жир, %">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              className="input"
              placeholder="0"
              value={form.bodyFatPct}
              onChange={(e) => update('bodyFatPct', e.target.value)}
            />
          </Field>
          <Field label="Мышцы, кг">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              className="input"
              placeholder="0"
              value={form.muscleKg}
              onChange={(e) => update('muscleKg', e.target.value)}
            />
          </Field>
          <Field label="Вода, л">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              className="input"
              placeholder="0"
              value={form.waterL}
              onChange={(e) => update('waterL', e.target.value)}
            />
          </Field>
          <Field label="Белок, кг">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              className="input"
              placeholder="0"
              value={form.proteinKg}
              onChange={(e) => update('proteinKg', e.target.value)}
            />
          </Field>
          <Field label="Минералы, кг">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              className="input"
              placeholder="0"
              value={form.mineralsKg}
              onChange={(e) => update('mineralsKg', e.target.value)}
            />
          </Field>
          <Field label="Висцеральный жир">
            <input
              type="number"
              inputMode="numeric"
              step="1"
              className="input"
              placeholder="0"
              value={form.visceralFat}
              onChange={(e) => update('visceralFat', e.target.value)}
            />
          </Field>
          <Field label="BMR, ккал">
            <input
              type="number"
              inputMode="numeric"
              step="1"
              className="input"
              placeholder="0"
              value={form.bmrKcal}
              onChange={(e) => update('bmrKcal', e.target.value)}
            />
          </Field>
          <Field label="ИМТ" hint="Пусто — рассчитаем">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              className="input"
              placeholder="авто"
              value={form.bmi}
              onChange={(e) => update('bmi', e.target.value)}
            />
          </Field>
          <Field label="Безжировая масса, кг" hint="Пусто — рассчитаем">
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              className="input"
              placeholder="авто"
              value={form.leanMassKg}
              onChange={(e) => update('leanMassKg', e.target.value)}
            />
          </Field>
        </div>

        <details className="rounded-xl border border-line bg-surface px-3 py-2.5">
          <summary className="cursor-pointer text-sm font-medium text-ink">
            Обхваты, см (опционально)
          </summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Талия">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                className="input"
                value={form.waist}
                onChange={(e) => update('waist', e.target.value)}
              />
            </Field>
            <Field label="Бёдра">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                className="input"
                value={form.hips}
                onChange={(e) => update('hips', e.target.value)}
              />
            </Field>
            <Field label="Грудь">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                className="input"
                value={form.chest}
                onChange={(e) => update('chest', e.target.value)}
              />
            </Field>
            <Field label="Рука">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                className="input"
                value={form.arm}
                onChange={(e) => update('arm', e.target.value)}
              />
            </Field>
            <Field label="Бедро">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                className="input"
                value={form.thigh}
                onChange={(e) => update('thigh', e.target.value)}
              />
            </Field>
          </div>
        </details>

        <Field label="Заметка">
          <textarea
            className="input min-h-[72px] resize-none"
            placeholder="Например: замер утром натощак"
            value={form.note}
            onChange={(e) => update('note', e.target.value)}
          />
        </Field>

        <div className="space-y-2">
          <button
            type="button"
            className="btn btn-primary w-full"
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? 'Сохраняем…' : measurement ? 'Сохранить изменения' : 'Сохранить замер'}
          </button>
          {measurement && (
            <button type="button" className="btn btn-danger w-full" onClick={() => void remove()}>
              Удалить замер
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
