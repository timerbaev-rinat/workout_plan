import { useAppStore } from '../store/useAppStore';

/** Единый контейнер тостов, доступный и в основном приложении, и в онбординге. */
export function ToastHost() {
  const toast = useAppStore((s) => s.toast);
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className="max-w-md rounded-xl border border-line bg-card px-4 py-2.5 text-sm text-ink shadow-lg"
      >
        {toast}
      </div>
    </div>
  );
}
