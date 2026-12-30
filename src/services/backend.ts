import { supabase } from './supabaseClient';

/** A write the database refused or never received, with a message fit to show the user. */
export class BackendError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    /** True when the request never reached the database, so it is safe to queue and retry. */
    readonly offline = false
  ) {
    super(message);
    this.name = 'BackendError';
  }
}

interface PostgrestLikeError {
  message: string;
  code?: string;
  details?: string | null;
}

const isNetworkFailure = (error: PostgrestLikeError) =>
  !navigator.onLine || (!error.code && /fetch|network|load failed|timeout/i.test(error.message));

export function toBackendError(action: string, error: PostgrestLikeError): BackendError {
  if (isNetworkFailure(error)) return new BackendError(`Couldn't ${action}: no connection to the database.`, undefined, true);
  if (error.code === '42501' || /row-level security/i.test(error.message)) {
    return new BackendError(`Couldn't ${action}: your account doesn't have permission. Sign in with the right role and try again.`, error.code);
  }
  if (error.code === 'PGRST301' || /jwt/i.test(error.message)) {
    return new BackendError(`Couldn't ${action}: your session has expired. Sign in again.`, error.code);
  }
  return new BackendError(`Couldn't ${action}: ${error.message}`, error.code);
}

/** Awaits a Supabase write and throws if it failed. supabase-js reports errors; it does not throw them. */
export async function must<T>(
  action: string,
  request: PromiseLike<{ data: T; error: PostgrestLikeError | null }>
): Promise<T> {
  const { data, error } = await request;
  if (error) throw toBackendError(action, error);
  return data;
}

/**
 * Updates a batch and confirms a row really changed. When a policy hides the row, Postgres
 * reports success with zero rows, which would otherwise look like a save.
 */
export async function updateBatch(action: string, batchCode: string, values: Record<string, unknown>) {
  const rows = await must(
    action,
    supabase
      .from('batches')
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq('batch_code', batchCode)
      .select('id, batch_code')
  );
  if (!rows || rows.length === 0) {
    throw new BackendError(`Couldn't ${action}: batch ${batchCode} isn't in the database, or your account can't change it.`, 'NO_ROWS');
  }
  return rows[0] as { id: string; batch_code: string };
}

/** The audit trail is secondary: a failure is logged, and never undoes the action it describes. */
export async function audit(entry: {
  action: string;
  actor_name: string;
  actor_role: string;
  entity_type: string;
  entity_id: string;
  details: unknown;
}) {
  const { error } = await supabase.from('audit_logs').insert(entry);
  if (error) console.warn('Audit entry was not stored:', error.message);
}

/** Readable and collision-safe, e.g. EVT-HARV-MB3K9X2F-7QD. */
export const uniqueCode = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`.toUpperCase();

/** A real digest of the captured file, so the seal can be recomputed and checked. */
export async function sha256(content: string): Promise<string> {
  if (!crypto.subtle) return 'unavailable';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content));
  return `sha256:${Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}
