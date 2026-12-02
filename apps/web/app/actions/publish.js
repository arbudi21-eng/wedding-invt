'use server';

import { revalidatePath } from 'next/cache';
import { getClaims } from '@/lib/supabase/server';
import { cleanLine } from '@/lib/draft';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function revalidateManage(slug) {
  revalidatePath('/dashboard');
  revalidatePath('/manage');
  revalidatePath(`/manage/${slug}`);
  revalidatePath(`/${slug}`);
}

/**
 * Publish an invitation for free. Ownership is enforced by the owner-only RLS
 * policies and the caller's Supabase session — never by a privileged key.
 *
 * The `(prevState, formData)` shape is required by React's useActionState.
 */
export async function publishInvitation(prevState, formData) {
  const id = cleanLine(formData.get('id'), 40);
  if (!UUID_RE.test(id)) return { ok: false, error: 'Undangan tidak diketahui.' };

  const { supabase, claims } = await getClaims();
  if (!claims?.sub) return { ok: false, error: 'Sesi Anda habis. Masuk kembali.' };

  const { data: existing, error: readError } = await supabase
    .from('weddings')
    .select('slug, status')
    .eq('id', id)
    .maybeSingle();

  if (readError) return { ok: false, error: 'Gagal terbitkan undangan. Coba lagi.' };
  if (!existing) return { ok: false, error: 'Undangan tidak ditemukan.' };

  if (existing.status === 'published') {
    revalidateManage(existing.slug);
    return { ok: true, slug: existing.slug };
  }

  const { data, error } = await supabase
    .from('weddings')
    .update({ status: 'published', published_at: new Date().toISOString() })
    .eq('id', id)
    .select('slug')
    .maybeSingle();

  if (error) return { ok: false, error: 'Gagal terbitkan undangan. Coba lagi.' };
  if (!data) return { ok: false, error: 'Undangan tidak ditemukan.' };

  revalidateManage(data.slug);
  return { ok: true, slug: data.slug };
}
