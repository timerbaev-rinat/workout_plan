import { useId } from 'react';
import { formatNumber } from '../lib/calc';
import { formatDayMonth } from '../lib/dates';

export interface LineChartPoint {
  date: string;
  value: number;
}

const WIDTH = 320;
const HEIGHT = 172;
const LEFT = 44;
const RIGHT = 314;
const TOP = 16;
const BOTTOM = 124;

function timeOf(date: string): number {
  return new Date(`${date}T00:00:00`).getTime();
}

/**
 * Лёгкий линейный SVG-график без внешних зависимостей.
 * Показывает сетку, подписи дат, последнее значение и (при наличии) линию цели.
 */
export function LineChart({
  points,
  unit,
  digits = 1,
  goalValue,
}: {
  points: LineChartPoint[];
  unit?: string;
  digits?: number;
  goalValue?: number;
}) {
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, '');

  if (points.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-muted">
        Нет данных за выбранный период — добавьте замер.
      </p>
    );
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const pad = span === 0 ? Math.max(Math.abs(max) * 0.02, 0.5) : span * 0.12;
  const lo = min - pad;
  const hi = max + pad;

  const times = points.map((p) => timeOf(p.date));
  const tMin = Math.min(...times);
  const tMax = Math.max(...times);

  const xOf = (time: number): number =>
    points.length === 1 || tMax === tMin
      ? (LEFT + RIGHT) / 2
      : LEFT + ((time - tMin) / (tMax - tMin)) * (RIGHT - LEFT);
  const yOf = (value: number): number => TOP + ((hi - value) / (hi - lo)) * (BOTTOM - TOP);

  const coords = points.map((p, index) => ({
    x: xOf(times[index]),
    y: yOf(p.value),
    date: p.date,
    value: p.value,
  }));

  const linePath = coords
    .map((c, index) => `${index === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)} ${BOTTOM} L${coords[0].x.toFixed(
    1,
  )} ${BOTTOM} Z`;

  const ticks = [
    { value: hi, y: TOP },
    { value: (hi + lo) / 2, y: (TOP + BOTTOM) / 2 },
    { value: lo, y: BOTTOM },
  ];

  const labelIndexes =
    points.length <= 2
      ? points.map((_, index) => index)
      : [0, Math.floor((points.length - 1) / 2), points.length - 1];

  const last = coords[coords.length - 1];
  const goalY =
    goalValue != null && goalValue >= lo && goalValue <= hi ? yOf(goalValue) : null;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto w-full"
      role="img"
      aria-label={`График динамики${unit ? `, ${unit}` : ''}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {ticks.map((tick, index) => (
        <g key={index}>
          <line
            x1={LEFT}
            x2={RIGHT}
            y1={tick.y}
            y2={tick.y}
            stroke="var(--line)"
            strokeWidth="1"
            strokeDasharray={index === 0 || index === ticks.length - 1 ? '0' : '3 4'}
          />
          <text
            x={LEFT - 6}
            y={tick.y + 3}
            textAnchor="end"
            fontSize="9"
            fill="var(--muted)"
          >
            {formatNumber(tick.value, digits)}
          </text>
        </g>
      ))}

      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {goalY != null && (
        <>
          <line
            x1={LEFT}
            x2={RIGHT}
            y1={goalY}
            y2={goalY}
            stroke="var(--warn)"
            strokeWidth="1.2"
            strokeDasharray="5 4"
          />
          <text x={RIGHT} y={goalY - 5} textAnchor="end" fontSize="9" fill="var(--warn)">
            цель
          </text>
        </>
      )}

      {coords.map((c, index) => (
        <circle
          key={index}
          cx={c.x}
          cy={c.y}
          r={index === coords.length - 1 ? 3.6 : 2.2}
          fill="var(--accent)"
          stroke="var(--surface)"
          strokeWidth={index === coords.length - 1 ? 1.5 : 0}
        />
      ))}

      <text
        x={last.x > RIGHT - 34 ? last.x - 8 : last.x}
        y={Math.max(TOP + 8, last.y - 9)}
        textAnchor={last.x > RIGHT - 34 ? 'end' : 'middle'}
        fontSize="11"
        fontWeight="600"
        fill="var(--ink)"
      >
        {formatNumber(last.value, digits)}
        {unit ? ` ${unit}` : ''}
      </text>

      {labelIndexes.map((index) => {
        const c = coords[index];
        const anchor = index === 0 ? 'start' : index === coords.length - 1 ? 'end' : 'middle';
        return (
          <text
            key={index}
            x={c.x}
            y={BOTTOM + 22}
            textAnchor={anchor}
            fontSize="9"
            fill="var(--muted)"
          >
            {formatDayMonth(c.date)}
          </text>
        );
      })}
    </svg>
  );
}
