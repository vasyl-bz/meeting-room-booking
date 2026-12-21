import type { Violation } from '../domain/rules';
import type { ErrorBody } from './contract';

/** Codes sent by the server, plus two that only the client can detect. */
export type ApiErrorCode = ErrorBody['code'] | 'NETWORK' | 'INVALID_RESPONSE';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  /** Broken rules reported by the server. Empty unless the code is VALIDATION. */
  readonly violations: readonly Violation[];
  /** True if a NETWORK error means that the server did not answer in time. */
  readonly timedOut: boolean;

  constructor(
    code: ApiErrorCode,
    message: string,
    options: { violations?: readonly Violation[]; timedOut?: boolean; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.code = code;
    this.violations = options.violations ?? [];
    this.timedOut = options.timedOut ?? false;
  }
}
