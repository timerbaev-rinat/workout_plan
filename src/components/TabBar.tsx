import { NavLink } from 'react-router-dom';
import {
  CalendarIcon,
  ChartIcon,
  DumbbellIcon,
  MoreIcon,
  NutritionIcon,
} from './icons';

const TABS = [
  { to: '/calendar', label: 'Календарь', Icon: CalendarIcon },
  { to: '/plans', label: 'Планы', Icon: DumbbellIcon },
  { to: '/progress', label: 'Прогресс', Icon: ChartIcon },
  { to: '/nutrition', label: 'Питание', Icon: NutritionIcon },
  { to: '/more', label: 'Ещё', Icon: MoreIcon },
];

export function TabBar() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface safe-bottom"
      aria-label="Основная навигация"
    >
      <div className="mx-auto grid w-full max-w-md grid-cols-5">
        {TABS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] transition ${
                isActive ? 'text-accent' : 'text-muted'
              }`
            }
          >
            <Icon className="h-[22px] w-[22px]" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
