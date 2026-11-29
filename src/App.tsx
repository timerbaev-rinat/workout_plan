import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { InstallBanner } from './components/InstallPrompt';
import { Layout } from './components/Layout';
import { ToastHost } from './components/ToastHost';
import { DumbbellIcon } from './components/icons';
import { db } from './db/db';
import { registerGlobalErrorHandlers } from './lib/errors';
import { requestPersistentStorage } from './lib/storage';
import { applyTheme } from './lib/theme';
import { BuilderPage } from './pages/BuilderPage';
import { CalendarPage } from './pages/CalendarPage';
import { MorePage } from './pages/MorePage';
import { NutritionPage } from './pages/NutritionPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PlanDetailPage } from './pages/PlanDetailPage';
import { PlansPage } from './pages/PlansPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProgressPage } from './pages/ProgressPage';
import { SessionPage } from './pages/SessionPage';
import { SettingsPage } from './pages/SettingsPage';
import { useAppStore } from './store/useAppStore';

/**
 * На GitHub Pages приложение живёт по подпути (`/workout_plan_fin/`),
 * поэтому роутеру нужен basename, совпадающий с базой сборки.
 */
const ROUTER_BASENAME = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-base px-6">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accentSoft text-accent">
        <DumbbellIcon className="h-8 w-8" />
      </div>
      <p className="text-lg font-semibold text-ink">Тренировки</p>
      <p className="text-sm text-muted">Загружаем данные с устройства…</p>
    </div>
  );
}

export default function App() {
  const init = useAppStore((s) => s.init);
  const notify = useAppStore((s) => s.notify);
  const ready = useAppStore((s) => s.ready);
  const theme = useAppStore((s) => s.theme);
  const profileCount = useLiveQuery(() => db.profiles.count(), []);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    // Пытаемся защитить данные от вытеснения браузером (best-effort).
    void requestPersistentStorage();
  }, []);

  useEffect(() => registerGlobalErrorHandlers(notify), [notify]);

  useEffect(() => {
    applyTheme(theme);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (theme === 'system') applyTheme(theme);
    };
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [theme]);

  if (!ready || profileCount === undefined) return <Splash />;
  if (profileCount === 0) {
    return (
      <>
        <OnboardingPage />
        <ToastHost />
      </>
    );
  }

  return (
    <BrowserRouter basename={ROUTER_BASENAME}>
      <InstallBanner />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/calendar" replace />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/plans/:planId" element={<PlanDetailPage />} />
          <Route path="/builder" element={<BuilderPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/nutrition" element={<NutritionPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="/more/profile" element={<ProfilePage />} />
          <Route path="/more/settings" element={<SettingsPage />} />
        </Route>
        <Route path="/session/:id" element={<SessionPage />} />
        <Route path="*" element={<Navigate to="/calendar" replace />} />
      </Routes>
      <ToastHost />
    </BrowserRouter>
  );
}
