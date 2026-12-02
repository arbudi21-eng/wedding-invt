// Dev accounts that may edit published invitations. The source of truth is the
// `dev_accounts` table in Supabase (see database/0007_dev_account.sql); the
// email list below is only a fallback for environments where the RPC is not
// available (e.g. tests / local dev without the migration applied).
export const DEV_EMAILS = new Set(['ekokarto66@gmail.com']);

export function isDevEmail(email) {
  return DEV_EMAILS.has(String(email || '').toLowerCase().trim());
}

/**
 * Resolve whether the current session is a dev account.
 *
 * Prefers the database's `is_dev()` RPC (uid-based, robust against missing
 * email claims in the JWT). Falls back to email matching from claims / getUser.
 */
export async function isDevAccount(supabase, claims) {
  // 1. Database source of truth (uid-based).
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('is_dev');
      if (!error && typeof data === 'boolean') return data;
    } catch {
      // fall through to email-based checks
    }
  }

  // 2. Email from claims (with getUser fallback).
  let email = claims?.email;
  if (!email && supabase) {
    try {
      const { data: userData } = await supabase.auth.getUser();
      email = userData?.user?.email;
    } catch {
      // ignore
    }
  }
  return isDevEmail(email);
}
