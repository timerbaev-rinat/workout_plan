import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { formatDateRu } from '../lib/dates';
import { uid } from '../lib/id';
import { MEAL_TYPES } from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import type { MealType, NutritionEntry } from '../types';
import { Field, Segmented } from './ui';
import { Sheet } from './Sheet';

function parseNum(value: string): number | undefined {
  const normalized = value.trim().replace(',', '.');
  if (normalized === '') return undefined;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

interface FormState {
  mealType: MealType;
  name: string;
  kcal: string;
  proteinG: string;
  fatG: string;
  carbsG: string;
}

function emptyForm(mealType: MealType): FormState {
  return { mealType, name: '', kcal: '', proteinG: '', fatG: '', carbsG: '' };
}

function entryToForm(entry: NutritionEntry): FormState {
  return {
    mealType: entry.mealType,
    name: entry.name,
    kcal: String(entry.kcal),
    proteinG: entry.proteinG ? String(entry.proteinG) : '',
    fatG: entry.fatG ? String(entry.fatG) : '',
    carbsG: entry.carbsG ? String(entry.carbsG) : '',
  };
}

export function NutritionEntrySheet({
  open,
  onClose,
  date,
  defaultMeal = 'breakfast',
  entry,
  templates = [],
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  defaultMeal?: MealType;
  entry?: NutritionEntry;
  templates?: NutritionEntry[];
  onSaved?: () => void;
}) {
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);
  const [form, setForm] = useState<FormState>(() => emptyForm(defaultMeal));
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(entry ? entryToForm(entry) : emptyForm(defaultMeal));
    setSaveAsTemplate(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entry?.id, defaultMeal]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function applyTemplate(template: NutritionEntry) {
    setForm({
      mealType: template.mealType,
      name: template.name,
      kcal: String(template.kcal),
      proteinG: template.proteinG ? String(template.proteinG) : '',
      fatG: template.fatG ? String(template.fatG) : '',
      carbsG: template.carbsG ? String(template.carbsG) : '',
    });
  }

  async function save() {
    if (!activeProfileId) return;
    if (!form.name.trim()) {
      notify('Укажите название приёма пищи');
      return;
    }
    const kcal = parseNum(form.kcal) ?? 0;
    const proteinG = parseNum(form.proteinG) ?? 0;
    const fatG = parseNum(form.fatG) ?? 0;
    const carbsG = parseNum(form.carbsG) ?? 0;

    setSaving(true);
    try {
      if (entry) {
        await db.nutrition.put({
          ...entry,
          mealType: form.mealType,
          name: form.name.trim(),
          kcal,
          proteinG,
          fatG,
          carbsG,
        });
        notify('Приём пищи обновлён');
      } else {
        await db.nutrition.add({
          id: uid(),
          profileId: activeProfileId,
          date,
          mealType: form.mealType,
          name: form.name.trim(),
          kcal,
          proteinG,
          fatG,
          carbsG,
        });
        if (saveAsTemplate) {
          await db.nutrition.add({
            id: uid(),
            profileId: activeProfileId,
            date: '',
            mealType: form.mealType,
            name: form.name.trim(),
            kcal,
            proteinG,
            fatG,
            carbsG,
            isTemplate: true,
          });
        }
        notify(saveAsTemplate ? 'Приём добавлен и сохранён в шаблоны' : 'Приём добавлен');
      }
      onSaved?.();
      onClose();
    } catch (error) {
      console.error('Не удалось сохранить приём пищи', error);
      notify('Не удалось сохранить приём пищи');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!entry) return;
    if (!window.confirm('Удалить этот приём пищи?')) return;
    try {
      await db.nutrition.delete(entry.id);
      notify('Приём пищи удалён');
      onSaved?.();
      onClose();
    } catch (error) {
      console.error('Не удалось удалить приём пищи', error);
      notify('Не удалось удалить приём пищи');
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={entry ? 'Изменить приём' : `Приём пищи · ${formatDateRu(date)}`}
    >
      <div className="space-y-4">
        <Segmented<MealType>
          value={form.mealType}
          onChange={(value) => update('mealType', value)}
          options={MEAL_TYPES.map((item) => ({ value: item.value, label: item.short }))}
        />

        {!entry && templates.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs text-muted">Быстро из шаблона</p>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {templates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => applyTemplate(template)}
                  className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink"
                >
                  {template.name}
                  <span className="ml-1 text-muted">{Math.round(template.kcal)} ккал</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <Field label="Название">
          <input
            type="text"
            className="input"
            placeholder="Например: омлет из 3 яиц"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
          />
        </Field>

        <Field label="Калории, ккал">
          <input
            type="number"
            inputMode="numeric"
            className="input"
            placeholder="0"
            value={form.kcal}
            onChange={(e) => update('kcal', e.target.value)}
          />
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Белки, г">
            <input
              type="number"
              inputMode="decimal"
              className="input px-2 text-center"
              placeholder="0"
              value={form.proteinG}
              onChange={(e) => update('proteinG', e.target.value)}
            />
          </Field>
          <Field label="Жиры, г">
            <input
              type="number"
              inputMode="decimal"
              className="input px-2 text-center"
              placeholder="0"
              value={form.fatG}
              onChange={(e) => update('fatG', e.target.value)}
            />
          </Field>
          <Field label="Углеводы, г">
            <input
              type="number"
              inputMode="decimal"
              className="input px-2 text-center"
              placeholder="0"
              value={form.carbsG}
              onChange={(e) => update('carbsG', e.target.value)}
            />
          </Field>
        </div>

        {!entry && (
          <label className="flex items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              className="h-5 w-5 rounded border-line accent-[var(--accent)]"
              checked={saveAsTemplate}
              onChange={(e) => setSaveAsTemplate(e.target.checked)}
            />
            Сохранить в шаблоны для быстрого добавления
          </label>
        )}

        <p className="text-[11px] leading-relaxed text-muted">
          Базы продуктов нет — значения ккал и БЖУ вводятся вручную с упаковки или из приложения
          производителя.
        </p>

        <div className="space-y-2">
          <button
            type="button"
            className="btn btn-primary w-full"
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? 'Сохраняем…' : entry ? 'Сохранить изменения' : 'Добавить приём'}
          </button>
          {entry && (
            <button type="button" className="btn btn-danger w-full" onClick={() => void remove()}>
              Удалить приём
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
