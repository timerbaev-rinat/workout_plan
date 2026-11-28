import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { db } from '../db/db';
import { toKey } from '../lib/dates';
import { maybeSendReminder, msUntilReminder } from '../lib/reminders';
import { useAppStore } from '../store/useAppStore';
import { Header } from './Header';
import { TabBar } from './TabBar';

function ReminderHost() {
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const notify = useAppStore((s) => s.notify);
  const settings = useLiveQuery(async () => db.settings.get('app'), []);
  const today = toKey(new Date());
  const sessions =
    useLiveQuery(
      async () =>
        activeProfileId
          ? db.scheduled
              .where('[profileId+date]')
              .equals([activeProfileId, today])
              .toArray()
          : [],
      [activeProfileId, today],
    ) ?? [];

  useEffect(() => {
    const reminders = settings?.reminders;
    if (!reminders?.enabled) return undefined;

    maybeSendReminder(reminders, sessions, notify);
    const ms = msUntilReminder(reminders);
    if (ms <= 0) return undefined;

    const timer = setTimeout(() => {
      maybeSendReminder(reminders, sessions, notify);
    }, ms);
    return () => clearTimeout(timer);
  }, [
    settings?.reminders.enabled,
    settings?.reminders.hour,
    settings?.reminders.minute,
    sessions,
    notify,
  ]);

  return null;
}

export function Layout() {
  return (
    <div className="min-h-dvh bg-base">
      <Header />
      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <Outlet />
      </main>
      <TabBar />
      <ReminderHost />
    </div>
  );
}
