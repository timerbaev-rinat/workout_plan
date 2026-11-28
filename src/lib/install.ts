import { INSTALL_HINT_KEY } from './constants';

/** Событие `beforeinstallprompt` не описано в стандартных типах DOM. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

/**
 * Перехватывает `beforeinstallprompt` как можно раньше — до первого рендера React.
 * На iOS событие не приходит, там показываем текстовую инструкцию.
 */
export function initInstallCapture(): void {
  if (typeof window === 'undefined') return;
  const marker = window as unknown as { __workoutInstallCapture?: boolean };
  if (marker.__workoutInstallCapture) return;
  marker.__workoutInstallCapture = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    installed = false;
    emit();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installed = true;
    emit();
  });
}

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Приложение уже запущено как установленное (standalone). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const displayMode = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const iosStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(displayMode || iosStandalone);
}

/** iOS/iPadOS: системного промпта установки нет, нужна инструкция. */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iphoneOrIpad = /iPad|iPhone|iPod/.test(ua);
  const ipadOS =
    /Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document;
  return iphoneOrIpad || ipadOS;
}

export function canPromptInstall(): boolean {
  return deferredPrompt !== null && !installed;
}

export async function promptInstall(): Promise<InstallOutcome> {
  if (!deferredPrompt) return 'unavailable';
  const event = deferredPrompt;
  deferredPrompt = null;
  try {
    await event.prompt();
    const choice = await event.userChoice;
    emit();
    return choice.outcome;
  } catch {
    emit();
    return 'unavailable';
  }
}

export function isInstallHintDismissed(): boolean {
  try {
    return localStorage.getItem(INSTALL_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissInstallHint(): void {
  try {
    localStorage.setItem(INSTALL_HINT_KEY, '1');
  } catch {
    /* localStorage недоступен — подсказка просто останется */
  }
}
