import type { Booking } from '../domain/booking';
import { addDays } from '../domain/time';

type SeedRow = [start: string, end: string, owner: 'me' | 'other', title?: string];

/** Keys are day offsets from today. Day 2 is left out on purpose: it stays empty. */
const SEED_DAYS: Record<string, SeedRow[]> = {
  '-4': [
    ['09:30', '11:00', 'other', 'Итоги квартала'],
    ['12:00', '13:00', 'me', 'Встреча один на один'],
    ['16:00', '17:00', 'me', 'Разбор задач'],
  ],
  '-1': [
    ['10:00', '11:00', 'me', 'Планёрка'],
    ['14:00', '15:30', 'other', 'Интервью с пользователями'],
  ],
  '0': [
    ['09:30', '10:30', 'me', 'Планёрка'],
    ['11:00', '12:00', 'other', 'Собеседование: frontend-разработчик'],
    ['13:00', '14:30', 'me', 'Демо для заказчика'],
    ['15:00', '15:45', 'other', 'Синхронизация с дизайнерами'],
    ['16:30', '17:30', 'me', 'Ретроспектива'],
  ],
  '1': [
    ['09:00', '10:00', 'me', 'Планирование спринта'],
    ['10:00', '11:30', 'other', 'Обсуждение архитектуры'],
    ['11:45', '12:30', 'me', 'Звонок с подрядчиком'],
    ['14:00', '16:00', 'other', 'Обучение новых сотрудников'],
    ['16:30', '17:00', 'me'],
  ],
  // Fully booked.
  '3': [
    ['09:00', '11:00', 'other', 'Квартальное планирование'],
    ['11:00', '12:30', 'me', 'Защита бюджета'],
    ['12:30', '14:00', 'other', 'Встреча с партнёрами'],
    ['14:00', '16:00', 'me', 'Воркшоп по продукту'],
    ['16:00', '18:00', 'other', 'Общая встреча отдела'],
  ],
  '6': [
    ['10:00', '11:00', 'other', 'Встреча с юристами'],
    ['15:00', '16:30', 'me', 'Подготовка презентации'],
  ],
};

const SEED_ID_PREFIX = 'seed_';

export function createSeedBookings(today: string): Booking[] {
  return Object.entries(SEED_DAYS).flatMap(([offset, rows]) =>
    rows.map(([start, end, owner, title], index) => ({
      id: `${SEED_ID_PREFIX}${offset}_${index + 1}`,
      date: addDays(today, Number(offset)),
      start,
      end,
      ...(title !== undefined && { title }),
      canEdit: owner === 'me',
    })),
  );
}

export function isSeedBooking(booking: Booking): boolean {
  return booking.id.startsWith(SEED_ID_PREFIX);
}
