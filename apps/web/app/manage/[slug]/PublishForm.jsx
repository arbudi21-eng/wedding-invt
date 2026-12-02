'use client';

import { useActionState, useEffect } from 'react';
import { publishInvitation } from '@/app/actions/publish';

/** Minimal free publish control: one action, one button. */
export default function PublishForm({ invitationId }) {
  const [state, formAction, pending] = useActionState(publishInvitation, {
    ok: false,
    error: '',
  });

  // Reload so the server component re-reads the row and shows the live link.
  useEffect(() => {
    if (state?.ok) window.location.reload();
  }, [state?.ok]);

  return (
    <div className="publish-form" style={{ marginTop: '1rem' }}>
      <p className="muted" style={{ margin: '0 0 0.75rem' }}>
        Terbitkan undangan ini secara gratis. Setelah itu, tautannya bisa dibagikan kepada tamu
        dan kontennya tetap bisa diedit kapan saja.
      </p>

      {state?.error ? (
        <p className="alert error" role="alert">
          {state.error}
        </p>
      ) : null}

      <form action={formAction}>
        <input type="hidden" name="id" value={invitationId} />
        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Menerbitkan…' : 'Terbitkan gratis'}
        </button>
      </form>

      {state?.ok ? (
        <p className="inline-note" role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
          Diterbitkan. Memuat ulang…
        </p>
      ) : null}
    </div>
  );
}
