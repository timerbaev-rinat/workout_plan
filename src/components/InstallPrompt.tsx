import { useLiveQuery } from 'dexie-react-hooks';
import { useState, useSyncExternalStore } from 'react';
import { db } from '../db/db';
import {
  canPromptInstall,
  dismissInstallHint,
  isInstallHintDismissed,
  isIOS,
  isStandalone,
  promptInstall,
  subscribeInstall,
} from '../lib/install';
import { useAppStore } from '../store/useAppStore';
import { Badge } from './ui';
import { DownloadIcon, PhoneIcon, ShareIcon, XIcon } from './icons';

function usePromptAvailable(): boolean {
  return useSyncExternalStore(subscribeInstall, canPromptInstall, () => false);
}

function useStandalone(): boolean {
  return useSyncExternalStore(subscribeInstall, isStandalone, () => false);
}

/** Ненавязчивый баннер установки на экран «Домой». */
export function InstallBanner() {
  const notify = useAppStore((s) => s.notify);
  const promptAvailable = usePromptAvailable();
  const standalone = useStandalone();
  const profileCount = useLiveQuery(() => db.profiles.count(), []) ?? 0;
  const [dismissed, setDismissed] = useState(isInstallHintDismissed);

  const ios = isIOS();
  if (standalone || dismissed || profileCount === 0 || (!promptAvailable && !ios)) {
    return null;
  }

  function hide() {
    dismissInstallHint();
    setDismissed(true);
  }

  async function install() {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      notify('Приложение устанавливается на устройство');
    } else if (outcome === 'dismissed') {
      notify('Установка отменена');
    } else {
      notify('Не удалось открыть установку — используйте меню браузера');
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 pt-3">
      <div className="card flex items-start gap-3 border-accentSoft p-3.5">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentSoft text-accent">
          {ios ? <PhoneIcon className="h-5 w-5" /> : <DownloadIcon className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">Установите приложение</p>
          {ios ? (
            <p className="mt-1 text-xs leading-relaxed text-muted">
              В Safari нажмите{' '}
              <span className="inline-flex items-center gap-1 font-medium text-ink">
                <ShareIcon className="h-3.5 w-3.5" /> «Поделиться»
              </span>{' '}
              → «На экран “Домой”». Приложение откроется без адресной строки и будет работать
              офлайн.
            </p>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Откройте приложение с домашнего экрана: без адресной строки и с полной работой
              офлайн.
            </p>
          )}
          {!ios && (
            <button type="button" className="btn btn-primary mt-2.5 w-full" onClick={() => void install()}>
              Установить
            </button>
          )}
          {ios && (
            <button type="button" className="btn btn-soft mt-2.5 w-full" onClick={hide}>
              Понятно
            </button>
          )}
        </div>
        <button
          type="button"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted"
          aria-label="Скрыть подсказку об установке"
          onClick={hide}
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Блок установки на экране настроек. */
export function InstallSection() {
  const notify = useAppStore((s) => s.notify);
  const promptAvailable = usePromptAvailable();
  const standalone = useStandalone();
  const ios = isIOS();

  async function install() {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      notify('Приложение устанавливается на устройство');
    } else if (outcome === 'dismissed') {
      notify('Установка отменена');
    } else {
      notify('Не удалось открыть установку — используйте меню браузера');
    }
  }

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink">Установка приложения</p>
        <Badge tone={standalone ? 'good' : 'accent'}>
          {standalone ? 'Установлено' : 'PWA'}
        </Badge>
      </div>

      {standalone ? (
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Приложение запущено с домашнего экрана — адресной строки нет, офлайн-режим доступен.
        </p>
      ) : (
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Добавьте приложение на домашний экран, чтобы открывать его одним касанием и работать без
          интернета.
        </p>
      )}

      {!standalone && promptAvailable && (
        <button type="button" className="btn btn-primary mt-3 w-full" onClick={() => void install()}>
          <DownloadIcon className="h-5 w-5" /> Установить приложение
        </button>
      )}

      {!standalone && !promptAvailable && ios && (
        <ol className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
          <li className="flex gap-2">
            <span className="font-semibold text-ink">1.</span>
            <span>
              Откройте приложение в Safari и нажмите{' '}
              <span className="inline-flex items-center gap-1 font-medium text-ink">
                <ShareIcon className="h-3.5 w-3.5" /> «Поделиться»
              </span>
              .
            </span>
          </li>
          <li className="flex gap-2">
            <span className="font-semibold text-ink">2.</span>
            <span>Выберите «На экран “Домой”» и подтвердите добавление.</span>
          </li>
          <li className="flex gap-2">
            <span className="font-semibold text-ink">3.</span>
            <span>Запускайте приложение с иконки — оно откроется без адресной строки.</span>
          </li>
        </ol>
      )}

      {!standalone && !promptAvailable && !ios && (
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Откройте меню браузера (⋮) и выберите «Установить приложение» или «Добавить на главный
          экран».
        </p>
      )}
    </section>
  );
}
