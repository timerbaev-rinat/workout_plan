import { Component, type ErrorInfo, type ReactNode } from 'react';
import { DumbbellIcon } from './icons';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Страховка от падения интерфейса: вместо белого экрана — понятное сообщение
 * и кнопки перезагрузки. Данные в IndexedDB при этом не теряются.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Ошибка интерфейса', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-base px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-dangerSoft text-danger">
          <DumbbellIcon className="h-8 w-8" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-ink">Что-то пошло не так</h1>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">
            Приложение столкнулось с ошибкой экрана. Данные на устройстве сохранены — попробуйте
            перезагрузить страницу.
          </p>
        </div>
        <p className="max-w-sm break-words rounded-xl border border-line bg-surface px-3 py-2 text-xs text-muted">
          {error.message}
        </p>
        <div className="flex w-full max-w-xs flex-col gap-2">
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={() => window.location.reload()}
          >
            Перезагрузить приложение
          </button>
          <button
            type="button"
            className="btn btn-ghost w-full"
            onClick={() => this.setState({ error: null })}
          >
            Продолжить работу
          </button>
        </div>
      </div>
    );
  }
}
