import { DOMAIN_ERROR_MESSAGES, type DomainErrorCode, type DomainRejection } from '../types';

/**
 * Outcome of a core operation on untrusted input. The core never throws for
 * invalid player or scenario data: it returns a rejection with a stable code
 * and safe English text (ADR-0007, errors.ts).
 */
export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly rejection: DomainRejection };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function reject<T = never>(code: DomainErrorCode): Result<T> {
  return { ok: false, rejection: { code, message: DOMAIN_ERROR_MESSAGES[code] } };
}

/** Unwrap a result that the caller has proven valid (tests, fixtures). Throws on rejection. */
export function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`Unexpected rejection ${result.rejection.code}: ${result.rejection.message}`);
  return result.value;
}
