import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useAppStore } from '../store/useAppStore';
import { CheckIcon } from './icons';
import { Sheet } from './Sheet';

const SEX_LABEL: Record<string, string> = { male: 'мужской', female: 'женский' };

export function ProfileSwitcher({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const profiles = useLiveQuery(() => db.profiles.toArray(), []) ?? [];
  const activeProfileId = useAppStore((s) => s.activeProfileId);
  const setActiveProfile = useAppStore((s) => s.setActiveProfile);
  const notify = useAppStore((s) => s.notify);

  async function select(id: string, name: string) {
    await setActiveProfile(id);
    onClose();
    notify(`Активный профиль: ${name}`);
  }

  return (
    <Sheet open={open} onClose={onClose} title="Профили">
      <div className="space-y-2">
        {profiles.map((profile) => {
          const active = profile.id === activeProfileId;
          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => void select(profile.id, profile.name)}
              className={`card flex w-full items-center gap-3 p-3 text-left transition ${
                active ? 'border-accent' : ''
              }`}
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-semibold ${
                  active ? 'bg-accent text-accent-ink' : 'bg-surface text-muted'
                }`}
              >
                {profile.name.trim().charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{profile.name}</span>
                <span className="block text-xs text-muted">
                  {SEX_LABEL[profile.sex]}, рост {profile.heightCm} см
                </span>
              </span>
              {active && <CheckIcon className="shrink-0 text-accent" />}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        Календарь, замеры и питание привязаны к активному профилю и не смешиваются между
        профилями.
      </p>
    </Sheet>
  );
}
