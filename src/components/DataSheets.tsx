import { useEffect, useState } from 'react';
import type { Backup, ProfileImportMode } from '../lib/backup';
import type { Profile } from '../types';
import { Field } from './ui';
import { Sheet } from './Sheet';

function countLabel(value: number, forms: [string, string, string]): string {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return `${value} ${forms[0]}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${value} ${forms[1]}`;
  return `${value} ${forms[2]}`;
}

export function ImportSheet({
  open,
  backup,
  conflict,
  busy,
  onClose,
  onImport,
}: {
  open: boolean;
  backup: Backup | null;
  conflict: boolean;
  busy: boolean;
  onClose: () => void;
  onImport: (mode: ProfileImportMode) => void;
}) {
  if (!backup) return null;

  return (
    <Sheet open={open} onClose={onClose} title="Импорт данных">
      {backup.kind === 'full' ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-warnSoft bg-warnSoft px-3 py-2.5 text-xs leading-relaxed text-warn">
            Полный бэкап заменит все профили, календарь, замеры, питание и настройки. Текущие
            данные будут удалены.
          </div>
          <p className="text-sm text-ink">
            Профилей в файле: {backup.profiles.length}. Экспортирован:{' '}
            {new Date(backup.exportedAt).toLocaleString('ru-RU')}.
          </p>
          <button
            type="button"
            className="btn btn-danger w-full"
            disabled={busy}
            onClick={() => onImport('replace')}
          >
            {busy ? 'Импортируем…' : 'Импортировать всё'}
          </button>
          <button type="button" className="btn btn-ghost w-full" onClick={onClose}>
            Отмена
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="card p-3">
            <p className="text-sm font-medium text-ink">{backup.profile.name}</p>
            <p className="mt-0.5 text-xs text-muted">
              {backup.profile.sex === 'male' ? 'мужской' : 'женский'} · рост{' '}
              {backup.profile.heightCm} см
            </p>
            <p className="mt-2 text-xs text-muted">
              {countLabel(backup.measurements.length, ['замер', 'замера', 'замеров'])} ·{' '}
              {countLabel(backup.scheduled.length, ['тренировка', 'тренировки', 'тренировок'])} ·{' '}
              {countLabel(
                backup.nutrition.filter((entry) => !entry.isTemplate).length,
                ['приём пищи', 'приёма пищи', 'приёмов пищи'],
              )}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Файл от {new Date(backup.exportedAt).toLocaleString('ru-RU')}
            </p>
          </div>

          {conflict && (
            <div className="rounded-xl border border-warnSoft bg-warnSoft px-3 py-2.5 text-xs leading-relaxed text-warn">
              Профиль с таким же идентификатором уже есть. Заменить его данные или сохранить
              импорт как новый профиль?
            </div>
          )}

          {conflict ? (
            <div className="space-y-2">
              <button
                type="button"
                className="btn btn-danger w-full"
                disabled={busy}
                onClick={() => onImport('replace')}
              >
                {busy ? 'Импортируем…' : 'Заменить данные профиля'}
              </button>
              <button
                type="button"
                className="btn btn-primary w-full"
                disabled={busy}
                onClick={() => onImport('copy')}
              >
                {busy ? 'Импортируем…' : 'Сохранить как новый профиль'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary w-full"
              disabled={busy}
              onClick={() => onImport('replace')}
            >
              {busy ? 'Импортируем…' : 'Импортировать профиль'}
            </button>
          )}

          <button type="button" className="btn btn-ghost w-full" onClick={onClose}>
            Отмена
          </button>
        </div>
      )}
    </Sheet>
  );
}

export function DeleteProfileSheet({
  open,
  profile,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  profile?: Profile;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  if (!profile) return null;
  const matches = typed.trim() === profile.name;

  return (
    <Sheet open={open} onClose={onClose} title="Удалить данные профиля">
      <div className="space-y-4">
        <div className="rounded-xl border border-dangerSoft bg-dangerSoft px-3 py-2.5 text-xs leading-relaxed text-danger">
          Будут удалены календарь, замеры, питание, шаблоны и цели профиля «{profile.name}».
          Действие нельзя отменить. Рекомендуем сначала сделать экспорт.
        </div>
        <Field label={`Введите имя профиля «${profile.name}» для подтверждения`}>
          <input
            type="text"
            className="input"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </Field>
        <button
          type="button"
          className="btn btn-danger w-full"
          disabled={!matches || busy}
          onClick={onConfirm}
        >
          {busy ? 'Удаляем…' : 'Удалить данные профиля'}
        </button>
        <button type="button" className="btn btn-ghost w-full" onClick={onClose}>
          Отмена
        </button>
      </div>
    </Sheet>
  );
}

export function ResetAppSheet({
  open,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [step, setStep] = useState<0 | 1>(0);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) {
      setStep(0);
      setTyped('');
    }
  }, [open]);

  return (
    <Sheet open={open} onClose={onClose} title="Сбросить приложение полностью">
      {step === 0 ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-dangerSoft bg-dangerSoft px-3 py-2.5 text-xs leading-relaxed text-danger">
            Будут удалены все профили, тренировки, замеры, питание, шаблоны, цели и настройки.
            Приложение вернётся к первому запуску. Это действие нельзя отменить.
          </div>
          <p className="text-xs leading-relaxed text-muted">
            Если данные могут понадобиться, сначала сделайте «Экспорт всего» — файл можно будет
            импортировать обратно.
          </p>
          <button type="button" className="btn btn-danger w-full" onClick={() => setStep(1)}>
            Продолжить
          </button>
          <button type="button" className="btn btn-ghost w-full" onClick={onClose}>
            Отмена
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Введите СБРОС для подтверждения">
            <input
              type="text"
              className="input"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          </Field>
          <button
            type="button"
            className="btn btn-danger w-full"
            disabled={typed.trim().toUpperCase() !== 'СБРОС' || busy}
            onClick={onConfirm}
          >
            {busy ? 'Сбрасываем…' : 'Удалить всё и начать заново'}
          </button>
          <button type="button" className="btn btn-ghost w-full" onClick={() => setStep(0)}>
            Назад
          </button>
        </div>
      )}
    </Sheet>
  );
}
