import type { PublicContent } from './types';

interface PublicError extends Error {
  code: string;
  status: number;
  fields?: Record<string, string>;
  service?: PublicContent;
}

// Cached local stores survive dev route recompilation; constructor identities do not.
// Membership records trusted construction, never a marker supplied on an error object.
const registryKey = Symbol.for('v2.public-errors');
const state = globalThis as typeof globalThis & { [registryKey]?: WeakSet<object> };
const publicErrors = (state[registryKey] ??= new WeakSet<object>());

export function registerPublicError(error: PublicError) {
  publicErrors.add(error);
}

export function isPublicError(error: unknown): error is PublicError {
  return typeof error === 'object' && error !== null && publicErrors.has(error);
}

export class AppError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
  ) {
    super(message);
    registerPublicError(this);
  }
}
