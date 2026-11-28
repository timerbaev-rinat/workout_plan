import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, ChartIcon, GearIcon } from '../components/icons';
import { db } from '../db/db';
import { ageFromBirthDate, formatNumber } from '../lib/calc';
import { useAppStore } from '../store/useAppStore';

export function MorePage() {
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const profile = useLiveQuery(
    async () => (activeProfileId ? db.profiles.get(activeProfileId) : undefined),
    [activeProfileId],
  );
  const latest = useLiveQuery(
    async () => {
      if (!activeProfileId) return undefined;
      const list = await db.measurements.where('profileId').equals(activeProfileId).toArray();
      return list.sort((a, b) => b.date.localeCompare(a.date))[0];
    },
    [activeProfileId],
  );
  const age = ageFromBirthDate(profile?.birthDate);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Ещё</h1>

      <div className="card p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-lg font-semibold text-accent-ink">
            {profile?.name.trim().charAt(0).toUpperCase() ?? '?'}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{profile?.name ?? 'Профиль'}</p>
            <p className="text-xs text-muted">
              {profile?.sex === 'male' ? 'мужской' : 'женский'}
              {age != null ? ` · ${age} лет` : ''}
              {profile ? ` · рост ${profile.heightCm} см` : ''}
            </p>
          </div>
        </div>
        {latest && (
          <p className="mt-3 text-xs text-muted">
            Текущий вес: <span className="font-medium text-ink">{formatNumber(latest.weightKg)} кг</span>
            {latest.bodyFatPct != null ? ` · жир ${formatNumber(latest.bodyFatPct)} %` : ''}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Link to="/more/profile" className="card flex items-center gap-3 p-3.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accentSoft text-accent">
            <ChartIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-ink">Профиль и замеры</span>
            <span className="block text-xs text-muted">Состав тела и история замеров</span>
          </span>
          <ArrowRightIcon className="h-5 w-5 text-muted" />
        </Link>

        <Link to="/more/settings" className="card flex items-center gap-3 p-3.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accentSoft text-accent">
            <GearIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-ink">Настройки</span>
            <span className="block text-xs text-muted">Тема, состав зала, данные</span>
          </span>
          <ArrowRightIcon className="h-5 w-5 text-muted" />
        </Link>
      </div>

      <div className="card p-4">
        <p className="text-sm font-medium text-ink">О приложении</p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Офлайн-дневник тренировок, замеров состава тела и питания. Все данные хранятся
          только на этом устройстве в IndexedDB — без аккаунтов, серверов и аналитики.
          Приложение работает без интернета после первой загрузки.
        </p>
        <p className="mt-2 text-xs text-muted">Версия данных: 1 · этап M5</p>
      </div>
    </div>
  );
}
