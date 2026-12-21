import { ApiError, type ApiErrorCode } from '../../api/errors';
import type { ViolationCode } from '../../domain/rules';

/** Failed requests. */
export const apiErrorMessages: Record<ApiErrorCode, string> = {
  CONFLICT: 'Это время только что заняли. Расписание обновлено, выберите другое время.',
  FORBIDDEN: 'Это бронирование другого пользователя, изменить его нельзя.',
  NOT_FOUND: 'Это бронирование уже удалено.',
  ALREADY_STARTED: 'Бронирование уже началось или завершилось, изменить его нельзя.',
  VALIDATION: 'Проверьте выделенные поля.',
  SERVER_ERROR: 'Сервер временно недоступен. Попробуйте ещё раз.',
  NETWORK: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
  INVALID_RESPONSE: 'Сервер вернул неожиданный ответ. Попробуйте позже.',
};

/** Replaces the CONFLICT text when the schedule could not be loaded after the conflict. */
export const conflictNotRefreshedMessage =
  'Это время только что заняли. Не удалось обновить расписание, выберите другое время или попробуйте ещё раз.';

export function getErrorMessage(error: unknown): string {
  return apiErrorMessages[error instanceof ApiError ? error.code : 'SERVER_ERROR'];
}

/** Broken business rules, shown next to a form field. */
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
