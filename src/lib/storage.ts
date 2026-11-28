export interface StorageInfo {
  usage?: number;
  quota?: number;
  persisted: boolean;
}

/**
 * Просит браузер не вытеснять данные приложения. На iOS Safari может вернуть false —
 * это не ошибка: данные всё равно живут в IndexedDB, пока пользователь не очистит сайт.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function storageInfo(): Promise<StorageInfo | null> {
  try {
    const persisted = (await navigator.storage?.persisted?.()) ?? false;
    if (!navigator.storage?.estimate) return { persisted };
    const estimate = await navigator.storage.estimate();
    return {
      usage: estimate.usage,
      quota: estimate.quota,
      persisted,
    };
  } catch {
    return null;
  }
}

export function formatBytes(bytes?: number | null): string {
  if (bytes == null || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} Б`;
  const units = ['КБ', 'МБ', 'ГБ'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} ${units[unit]}`;
}
