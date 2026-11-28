import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../db/db';
import { useAppStore } from '../store/useAppStore';
import { ChevronDownIcon, GearIcon } from './icons';
import { ProfileSwitcher } from './ProfileSwitcher';

export function Header() {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const profile = useLiveQuery(
    async () => (activeProfileId ? db.profiles.get(activeProfileId) : undefined),
    [activeProfileId],
  );

  return (
    <header
      className="sticky top-0 z-30 border-b border-line bg-base"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between px-4">
        <button
          type="button"
          onClick={() => setSwitcherOpen(true)}
          className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-2 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-ink">
            {profile?.name.trim().charAt(0).toUpperCase() ?? '?'}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">
              {profile?.name ?? 'Профиль'}
            </span>
            <span className="block text-[11px] text-muted">Активный профиль</span>
          </span>
          <ChevronDownIcon className="h-4 w-4 shrink-0 text-muted" />
        </button>
        <Link
          to="/more/settings"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-muted"
          aria-label="Настройки"
        >
          <GearIcon />
        </Link>
      </div>
      <ProfileSwitcher open={switcherOpen} onClose={() => setSwitcherOpen(false)} />
    </header>
  );
}
