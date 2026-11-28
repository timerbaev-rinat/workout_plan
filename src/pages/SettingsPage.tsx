import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DeleteProfileSheet, ImportSheet, ResetAppSheet } from '../components/DataSheets';
import { InstallSection } from '../components/InstallPrompt';
import { ChevronLeftIcon } from '../components/icons';
import { Badge, Field, Segmented } from '../components/ui';
import { MACHINES } from '../data/machines';
import { db } from '../db/db';
import {
  buildFullBackup,
  buildProfileBackup,
  deleteProfileData,
  downloadJson,
  fullBackupFilename,
  importFullBackup,
  importProfileBackup,
  parseBackup,
  profileBackupFilename,
  resetAppData,
  type Backup,
  type ProfileImportMode,
} from '../lib/backup';
import { requestReminderPermission, reminderPermission } from '../lib/reminders';
import {
  formatBytes,
  requestPersistentStorage,
  storageInfo,
  type StorageInfo,
} from '../lib/storage';
import { useAppStore } from '../store/useAppStore';
import type { ReminderSettings, Theme } from '../types';

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition ${
        checked ? 'bg-accent' : 'bg-line'
      }`}
    >
      <span
        className={`h-6 w-6 rounded-full bg-white shadow transition ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  );
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function SettingsPage() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const hiddenMachines = useAppStore((s) => s.hiddenMachines);
  const toggleMachine = useAppStore((s) => s.toggleMachine);
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const setActiveProfile = useAppStore((s) => s.setActiveProfile);
  const notify = useAppStore((s) => s.notify);

  const settings = useLiveQuery(async () => db.settings.get('app'), []);
  const profile = useLiveQuery(
    async () => (activeProfileId ? db.profiles.get(activeProfileId) : undefined),
    [activeProfileId],
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [permission, setPermission] = useState(reminderPermission());
  const [importData, setImportData] = useState<{
    backup: Backup;
    conflict: boolean;
  } | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [storage, setStorage] = useState<StorageInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    void storageInfo().then((info) => {
      if (!cancelled) setStorage(info);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const reminders: ReminderSettings =
    settings?.reminders ?? { enabled: false, hour: 19, minute: 0 };

  async function updateReminders(patch: Partial<ReminderSettings>) {
    if (!settings) return;
    await db.settings.put({
      ...settings,
      reminders: { ...settings.reminders, ...patch },
    });
  }

  async function toggleReminders() {
    if (!settings) return;
    const enabled = !settings.reminders.enabled;
    if (enabled) {
      const state = await requestReminderPermission();
      setPermission(state);
      if (state === 'denied') {
        notify('Уведомления запрещены в браузере — напомним внутри приложения');
      } else if (state === 'unsupported') {
        notify('Браузер не поддерживает уведомления — напомним внутри приложения');
      }
    }
    await updateReminders({ enabled });
    notify(enabled ? 'Напоминания включены' : 'Напоминания выключены');
  }

  async function changeReminderTime(value: string) {
    const [hour, minute] = value.split(':').map(Number);
    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      await updateReminders({ hour, minute });
    }
  }

  async function exportProfile() {
    if (!activeProfileId) {
      notify('Нет активного профиля');
      return;
    }
    try {
      const backup = await buildProfileBackup(activeProfileId);
      if (!backup) {
        notify('Профиль не найден');
        return;
      }
      downloadJson(profileBackupFilename(backup.profile), backup);
      notify('Файл профиля скачан');
    } catch (error) {
      console.error('Не удалось экспортировать профиль', error);
      notify('Не удалось экспортировать профиль');
    }
  }

  async function exportAll() {
    try {
      const backup = await buildFullBackup();
      downloadJson(fullBackupFilename(), backup);
      notify('Полный бэкап скачан');
    } catch (error) {
      console.error('Не удалось экспортировать данные', error);
      notify('Не удалось экспортировать данные');
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseBackup(text);
      if (backup.kind === 'profile') {
        const existing = await db.profiles.get(backup.profile.id);
        setImportData({ backup, conflict: Boolean(existing) });
      } else {
        setImportData({ backup, conflict: false });
      }
    } catch (error) {
      console.error('Не удалось прочитать файл', error);
      notify(error instanceof Error ? error.message : 'Не удалось прочитать файл');
    }
  }

  async function applyImport(mode: ProfileImportMode) {
    if (!importData) return;
    setImportBusy(true);
    try {
      if (importData.backup.kind === 'full') {
        await importFullBackup(importData.backup);
        notify('Полный бэкап импортирован');
        window.location.reload();
        return;
      }
      const imported = await importProfileBackup(importData.backup, mode);
      await setActiveProfile(imported.id);
      notify(`Профиль «${imported.name}» импортирован`);
      setImportData(null);
    } catch (error) {
      console.error('Не удалось импортировать данные', error);
      notify('Не удалось импортировать данные');
    } finally {
      setImportBusy(false);
    }
  }

  async function confirmDeleteProfile() {
    if (!activeProfileId) return;
    setDeleteBusy(true);
    try {
      const name = profile?.name ?? 'профиля';
      await deleteProfileData(activeProfileId);
      const remaining = await db.profiles.toArray();
      await setActiveProfile(remaining[0]?.id ?? '');
      notify(`Данные профиля «${name}» удалены`);
      setDeleteOpen(false);
    } catch (error) {
      console.error('Не удалось удалить данные профиля', error);
      notify('Не удалось удалить данные профиля');
    } finally {
      setDeleteBusy(false);
    }
  }

  async function enablePersistence() {
    const granted = await requestPersistentStorage();
    setStorage(await storageInfo());
    notify(
      granted
        ? 'Браузер будет хранить данные приложения'
        : 'Браузер не закрепил хранилище — делайте экспорт раз в неделю',
    );
  }

  async function confirmReset() {
    setResetBusy(true);
    try {
      await resetAppData();
      window.location.reload();
    } catch (error) {
      console.error('Не удалось сбросить приложение', error);
      notify('Не удалось сбросить приложение');
      setResetBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Link to="/more" className="flex items-center gap-1 text-sm text-muted">
        <ChevronLeftIcon className="h-4 w-4" /> Ещё
      </Link>
      <h1 className="text-xl font-semibold">Настройки</h1>

      <section className="card p-4">
        <p className="mb-2 text-sm font-medium text-ink">Тема</p>
        <Segmented<Theme>
          value={theme}
          onChange={(value) => void setTheme(value)}
          options={[
            { value: 'system', label: 'Системная' },
            { value: 'light', label: 'Светлая' },
            { value: 'dark', label: 'Тёмная' },
          ]}
        />
        <p className="mt-2 text-xs text-muted">
          По умолчанию — спокойная тёмная тема. Светлая включается автоматически при системной
          настройке.
        </p>
      </section>

      <section className="card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink">Напоминания о тренировке</p>
            <p className="text-xs text-muted">
              {reminders.enabled
                ? `Включены в ${pad(reminders.hour)}:${pad(reminders.minute)}`
                : 'Выключены'}
            </p>
          </div>
          <Switch
            checked={reminders.enabled}
            label="Напоминания о тренировке"
            onChange={() => void toggleReminders()}
          />
        </div>

        {reminders.enabled && (
          <div className="mt-3">
            <Field label="Время напоминания">
              <input
                type="time"
                className="input"
                value={`${pad(reminders.hour)}:${pad(reminders.minute)}`}
                onChange={(e) => void changeReminderTime(e.target.value)}
              />
            </Field>
          </div>
        )}

        <p className="mt-2 text-xs leading-relaxed text-muted">
          В день тренировки покажем уведомление, если есть запланированное занятие. Если браузер
          не поддерживает уведомления или доступ запрещён, напоминание появится внутри приложения.
        </p>
        {reminders.enabled && permission === 'denied' && (
          <p className="mt-1 text-[11px] text-warn">
            Уведомления запрещены в настройках браузера — будет показано сообщение в приложении.
          </p>
        )}
        {reminders.enabled && permission === 'unsupported' && (
          <p className="mt-1 text-[11px] text-warn">
            Этот браузер не поддерживает системные уведомления — напомним внутри приложения.
          </p>
        )}
      </section>

      <InstallSection />

      <section className="card p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-ink">Единицы измерения</p>
          <Badge tone="accent">кг · см</Badge>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Вес и рабочие веса — в килограммах, рост и обхваты — в сантиметрах. Калории — в ккал,
          БЖУ — в граммах.
        </p>
      </section>

      <section className="card p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-ink">Состав зала</p>
          <Badge tone="accent">DDX</Badge>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Снимите галочку с тренажёров, которых нет в вашем клубе, — они не будут показываться в
          конструкторе.
        </p>
        <div className="mt-3 divide-y divide-line">
          {MACHINES.map((machine) => {
            const present = !hiddenMachines.includes(machine.id);
            return (
              <div key={machine.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink">{machine.name}</p>
                  <p className="text-[11px] text-muted">
                    {machine.muscles.join(', ')}
                    {machine.optional ? ' · опционально' : ''}
                  </p>
                </div>
                <Switch
                  checked={present}
                  label={`${machine.name} есть в зале`}
                  onChange={() => void toggleMachine(machine.id)}
                />
              </div>
            );
          })}
        </div>
      </section>

      <section className="card p-4">
        <p className="text-sm font-medium text-ink">Данные</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Экспорт профиля сохраняет календарь, замеры, питание, цели и шаблоны в JSON-файл.
          Делайте экспорт раз в неделю — данные хранятся только на устройстве.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!activeProfileId}
            onClick={() => void exportProfile()}
          >
            Экспорт профиля
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void exportAll()}>
            Экспорт всего
          </button>
        </div>

        <button
          type="button"
          className="btn btn-soft mt-2 w-full"
          onClick={() => fileInputRef.current?.click()}
        >
          Импорт JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => void handleFile(event)}
        />

        <div className="mt-3 space-y-2">
          <button
            type="button"
            className="btn btn-danger w-full"
            disabled={!profile}
            onClick={() => setDeleteOpen(true)}
          >
            Удалить данные профиля
          </button>
          <button
            type="button"
            className="btn btn-ghost w-full text-danger"
            onClick={() => setResetOpen(true)}
          >
            Сбросить приложение полностью
          </button>
        </div>

        {storage && (
          <div className="mt-3 rounded-xl border border-line bg-surface px-3 py-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Занято на устройстве</span>
              <span className="font-medium text-ink">
                {formatBytes(storage.usage)}
                {storage.quota ? ` из ${formatBytes(storage.quota)}` : ''}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="text-muted">Постоянное хранение</span>
              <span className={storage.persisted ? 'font-medium text-good' : 'font-medium text-warn'}>
                {storage.persisted ? 'разрешено' : 'не закреплено'}
              </span>
            </div>
            {!storage.persisted && (
              <button
                type="button"
                className="btn btn-ghost mt-2 w-full"
                onClick={() => void enablePersistence()}
              >
                Закрепить данные в браузере
              </button>
            )}
          </div>
        )}

        <p className="mt-2 text-[11px] text-muted">
          Версия схемы данных: {settings?.schemaVersion ?? 1}
        </p>
      </section>

      <section className="card p-4">
        <p className="text-sm font-medium text-ink">Приватность</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Приложение не отправляет пользовательские данные в сеть: нет аккаунтов, аналитики и
          рекламы. Всё хранится в IndexedDB на этом устройстве. После первого открытия приложение
          работает офлайн.
        </p>
        <p className="mt-2 text-xs text-muted">Версия приложения: 1.0.0 (M5)</p>
      </section>

      <ImportSheet
        open={importData !== null}
        backup={importData?.backup ?? null}
        conflict={importData?.conflict ?? false}
        busy={importBusy}
        onClose={() => {
          if (!importBusy) setImportData(null);
        }}
        onImport={(mode) => void applyImport(mode)}
      />

      <DeleteProfileSheet
        open={deleteOpen}
        profile={profile}
        busy={deleteBusy}
        onClose={() => {
          if (!deleteBusy) setDeleteOpen(false);
        }}
        onConfirm={() => void confirmDeleteProfile()}
      />

      <ResetAppSheet
        open={resetOpen}
        busy={resetBusy}
        onClose={() => {
          if (!resetBusy) setResetOpen(false);
        }}
        onConfirm={() => void confirmReset()}
      />
    </div>
  );
}
