import type { Violation } from '../domain/rules';
import type { ErrorBody } from './contract';

/** Codes sent by the server, plus two that only the client can detect. */
export type ApiErrorCode = ErrorBody['code'] | 'NETWORK' | 'INVALID_RESPONSE';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  /** Broken rules reported by the server. Empty unless the code is VALIDATION. */
  readonly violations: readonly Violation[];

  constructor(
    code: ApiErrorCode,
    message: string,
    options: { violations?: readonly Violation[]; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.code = code;
    this.violations = options.violations ?? [];
  }
}
