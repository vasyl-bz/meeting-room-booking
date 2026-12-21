import type { z } from 'zod';
import { apiBaseUrl } from '../config';
import { errorBodySchema, type ErrorBody } from './contract';
import { ApiError } from './errors';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal | undefined;
}

/**
 * Sends a request and validates the response. Every failure becomes an ApiError,
 * except an aborted request: its AbortError is passed on, because nothing went wrong.
 */
export async function request<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  { method = 'GET', body, signal }: RequestOptions = {},
): Promise<z.infer<Schema>> {
  const { response, text } = await send(`${apiBaseUrl}${path}`, {
    method,
    signal: signal ?? null,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });

  const json = parseJson(text);
  if (!response.ok) {
    throw toApiError(response.status, json);
  }

  const result = schema.safeParse(json);
  if (!result.success) {
    throw new ApiError('INVALID_RESPONSE', `Unexpected response: ${method} ${path}`, {
      cause: result.error,
    });
  }
  return result.data;
}

/** Reads the body here too, because the connection can also drop while it is loading. */
async function send(url: string, init: RequestInit) {
  try {
    const response = await fetch(url, init);
    return { response, text: await response.text() };
  } catch (error) {
    if (init.signal?.aborted) {
      throw error;
    }
    throw new ApiError('NETWORK', 'Request failed', { cause: error });
  }
}

/** Returns undefined for an empty or malformed body; the caller's schema decides. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function toApiError(status: number, body: unknown): ApiError {
  const parsed = errorBodySchema.safeParse(body);
  if (!parsed.success) {
    return new ApiError(codeFromStatus(status), `HTTP ${status}`);
  }
  const { code, message, violations = [] } = parsed.data;
  return new ApiError(code, message ?? `HTTP ${status}`, { violations });
}

function codeFromStatus(status: number): ErrorBody['code'] {
  switch (status) {
    case 400:
    case 422:
      return 'VALIDATION';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    default:
      return 'SERVER_ERROR';
  }
}
