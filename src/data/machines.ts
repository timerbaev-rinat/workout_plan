import type { Machine } from '../types';

/**
 * Каталог тренажёров зала DDX (раздел 8.6).
 * Сеть оснащается Technogym/Matrix; список — стандартный набор залов сети.
 * Отсутствующие в конкретном клубе тренажёры скрываются в настройках («Состав зала»).
 */
export const MACHINES: Machine[] = [
  {
    id: 'smith',
    name: 'Рама Смита',
    muscles: ['ноги', 'ягодицы', 'спина'],
    optional: false,
    exercisesM: 'приседания 3×8–10; румынская тяга 3×8–10',
    exercisesF: 'приседания 3×12; румынская тяга 3×10–12',
  },
  {
    id: 'leg-press',
    name: 'Жим ногами',
    muscles: ['ноги', 'ягодицы'],
    optional: false,
    exercisesM: '3×8–12',
    exercisesF: '3×12–15 (стопы выше на платформе — акцент ягодицы)',
  },
  {
    id: 'hack-squat',
    name: 'Гакк-присед',
    muscles: ['ноги', 'ягодицы'],
    optional: true,
    exercisesM: '3×10–12',
    exercisesF: '3×12–15',
  },
  {
    id: 'pendulum-squat',
    name: 'Маятниковый присед',
    muscles: ['ноги', 'ягодицы'],
    optional: true,
    exercisesM: '3×10–12',
    exercisesF: '3×12–15',
  },
  {
    id: 'chest-press',
    name: 'Жим от груди сидя',
    muscles: ['грудь', 'руки'],
    optional: false,
    exercisesM: '3×8–10',
    exercisesF: '3×10–12',
  },
  {
    id: 'pec-deck',
    name: '«Бабочка»',
    muscles: ['грудь'],
    optional: false,
    exercisesM: '3×10–12',
    exercisesF: '3×12–15',
  },
  {
    id: 'chest-press-standing',
    name: 'Жим от груди стоя',
    muscles: ['грудь', 'плечи', 'руки'],
    optional: true,
    exercisesM: '3×8–10',
    exercisesF: '3×10–12',
  },
  {
    id: 'lat-pulldown',
    name: 'Верхний блок (вертикальная тяга)',
    muscles: ['спина', 'руки'],
    optional: false,
    exercisesM: '3×8–10',
    exercisesF: '3×10–12',
  },
  {
    id: 'seated-row',
    name: 'Горизонтальная тяга сидя',
    muscles: ['спина', 'плечи'],
    optional: false,
    exercisesM: '3×10–12',
    exercisesF: '3×10–12',
  },
  {
    id: 'lever-row',
    name: 'Рычажная тяга к поясу',
    muscles: ['спина'],
    optional: true,
    exercisesM: '3×8–10',
    exercisesF: '3×10–12',
  },
  {
    id: 'shoulder-press',
    name: 'Жим от плеч сидя',
    muscles: ['плечи', 'руки'],
    optional: false,
    exercisesM: '3×8–12',
    exercisesF: '3×10–12',
  },
  {
    id: 'reverse-pec-deck',
    name: 'Обратная «бабочка»',
    muscles: ['плечи', 'спина'],
    optional: false,
    exercisesM: '3×12–15',
    exercisesF: '3×12–15',
  },
  {
    id: 'biceps-machine',
    name: 'Бицепс-машина / блок на бицепс',
    muscles: ['руки'],
    optional: false,
    exercisesM: '3×10–12',
    exercisesF: '3×12–15',
  },
  {
    id: 'triceps-pushdown',
    name: 'Блок на трицепс',
    muscles: ['руки'],
    optional: false,
    exercisesM: '3×10–15',
    exercisesF: '3×12–15',
  },
  {
    id: 'ab-machine',
    name: 'Пресс-машина',
    muscles: ['кор'],
    optional: false,
    exercisesM: '3×12–15',
    exercisesF: '3×12–15',
  },
  {
    id: 'captains-chair',
    name: 'Подъём ног в тренажёре (captain’s chair)',
    muscles: ['кор'],
    optional: false,
    exercisesM: '3×10–15',
    exercisesF: '3×10–15',
  },
  {
    id: 'hyperextension',
    name: 'Гиперэкстензия',
    muscles: ['спина', 'ягодицы', 'ноги'],
    optional: false,
    exercisesM: '3×12–15 (при лёгкости — с блином)',
    exercisesF: '3×12–15',
  },
  {
    id: 'glute-bridge',
    name: 'Ягодичный мост в тренажёре',
    muscles: ['ягодицы', 'ноги'],
    optional: true,
    exercisesM: '3×10–12',
    exercisesF: '3×12–15',
  },
  {
    id: 'leg-extension',
    name: 'Разгибание ног (leg extension)',
    muscles: ['ноги'],
    optional: false,
    exercisesM: '3×12–15',
    exercisesF: '3×12–15',
  },
  {
    id: 'leg-curl',
    name: 'Сгибание ног лёжа/сидя (leg curl)',
    muscles: ['ноги'],
    optional: false,
    exercisesM: '3×10–12',
    exercisesF: '3×12–15',
  },
  {
    id: 'abduction',
    name: 'Отведение ног сидя (abduction)',
    muscles: ['ягодицы', 'ноги'],
    optional: false,
    exercisesM: '3×12–15',
    exercisesF: '3×15–20',
  },
  {
    id: 'adduction',
    name: 'Приведение ног сидя (adduction)',
    muscles: ['ноги'],
    optional: false,
    exercisesM: '3×12–15',
    exercisesF: '3×15–20',
  },
  {
    id: 'calf',
    name: 'Икроножный тренажёр',
    muscles: ['ноги'],
    optional: false,
    exercisesM: '3×15–20',
    exercisesF: '3×15–20',
  },
  {
    id: 'cardio',
    name: 'Кардиозона: дорожка, эллипс, степпер, гребной, аэробайк',
    muscles: ['выносливость'],
    optional: false,
    exercisesM: '10–40 мин; интервалы 1 мин ускорение / 2 мин спокойный',
    exercisesF: '10–40 мин; низкоударные режимы (эллипс, степпер, гребной)',
  },
];

export interface MachineVariant {
  label: string;
  sets: number;
  reps: string;
  note?: string;
}

/**
 * Разбирает строку рекомендаций вида
 * «приседания 3×8–10; румынская тяга 3×8–10» или «3×12–15 (стопы выше)».
 */
export function parseMachineVariants(rec: string): MachineVariant[] {
  return rec
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const noteMatch = part.match(/\(([^)]+)\)/);
      const note = noteMatch ? noteMatch[1].trim() : undefined;
      const labeled = part.match(/^([^\d]*?)\s*(\d+)\s*×\s*([\d–-]+)/);
      if (labeled) {
        return {
          label: labeled[1].trim(),
          sets: Number(labeled[2]),
          reps: labeled[3],
          note,
        };
      }
      const plain = part.match(/(\d+)\s*×\s*([\d–-]+)/);
      if (plain) {
        return { label: '', sets: Number(plain[1]), reps: plain[2], note };
      }
      return { label: '', sets: 3, reps: '10–12', note };
    });
}

export function machinesForCategory(
  categoryMuscles: string[],
  hiddenIds: string[] = [],
): Machine[] {
  return MACHINES.filter(
    (m) =>
      !hiddenIds.includes(m.id) &&
      m.muscles.some((muscle) => categoryMuscles.includes(muscle)),
  );
}
