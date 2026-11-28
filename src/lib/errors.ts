export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Неизвестная ошибка';
}

/** Ошибки квоты/хранилища, которые имеет смысл объяснить пользователю. */
export function isStorageError(error: unknown): boolean {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    if (
      ['QuotaExceededError', 'UnknownError', 'InvalidStateError', 'NotFoundError'].includes(
        error.name,
      )
    ) {
      return true;
    }
  }
  const message = errorMessage(error).toLowerCase();
  return /quota|storage|indexeddb|database|transaction|место/i.test(message);
}

/** Человеческое сообщение для неудачной записи. */
export function saveErrorMessage(error: unknown, fallback: string): string {
  if (isStorageError(error)) {
    return 'Не хватает места в хранилище устройства. Освободите память и попробуйте снова.';
  }
  return fallback;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Повторяет операцию записи при сбое (N-6). Операции записи в IndexedDB идемпотентны,
 * поэтому безопасно повторять их целиком.
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  attempts = 3,
  delayMs = 200,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(delayMs * attempt);
    }
  }
  throw lastError;
}

let lastReportedMessage = '';
let lastReportedAt = 0;

/**
 * Глобальные обработчики ошибок: показывают тост, чтобы сбой не оставался незамеченным.
 * Возвращает функцию отписки.
 */
export function registerGlobalErrorHandlers(
  onError: (message: string) => void,
): () => void {
  const report = (error: unknown) => {
    const message = errorMessage(error);
    const now = Date.now();
    // Не заваливаем пользователя одинаковыми сообщениями подряд.
    if (message === lastReportedMessage && now - lastReportedAt < 4000) return;
    lastReportedMessage = message;
    lastReportedAt = now;
    onError(isStorageError(error) ? saveErrorMessage(error, message) : message);
  };

  const handleError = (event: ErrorEvent) => {
    console.error('Необработанная ошибка', event.error ?? event.message);
    report(event.error ?? event.message);
  };

  const handleRejection = (event: PromiseRejectionEvent) => {
    console.error('Необработанный reject', event.reason);
    report(event.reason);
  };

  window.addEventListener('error', handleError);
  window.addEventListener('unhandledrejection', handleRejection);
  return () => {
    window.removeEventListener('error', handleError);
    window.removeEventListener('unhandledrejection', handleRejection);
  };
}
