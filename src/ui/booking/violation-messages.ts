import type { ViolationCode } from '../../domain/rules';

export const violationMessages: Record<ViolationCode, string> = {
  DATE_IN_PAST: 'Нельзя забронировать прошедшую дату.',
  START_IN_PAST: 'Это время уже прошло. Выберите более позднее начало.',
  BEFORE_OPENING: 'Переговорная открывается в 09:00.',
  AFTER_CLOSING: 'Бронь должна закончиться не позже 18:00.',
  END_NOT_AFTER_START: 'Окончание должно быть позже начала.',
  TOO_SHORT: 'Минимальная длительность — 30 минут.',
  TOO_LONG: 'Максимальная длительность — 2 часа.',
  OVERLAP: 'Это время уже занято. Выберите другое.',
  TITLE_TOO_LONG: 'Название должно быть не длиннее 100 символов.',
};
