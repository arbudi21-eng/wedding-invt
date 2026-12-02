import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import SiteHeader from '@/components/site-header';
import { getClaims } from '@/lib/supabase/server';
import { designName } from '@/lib/designs';
import { draftTitle, formatDateISO } from '@/lib/draft';
import PublishForm from './PublishForm';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Kelola undangan',
};

const COLUMNS = 'id, slug, design, status, content, created_at, updated_at, published_at';

export default async function ManagePage({ params }) {
  const { slug } = await params;

  const { supabase, claims } = await getClaims();
  if (!claims?.sub) redirect(`/login?next=${encodeURIComponent(`/manage/${slug}`)}`);

  const { data: wedding, error } = await supabase
    .from('weddings')
    .select(COLUMNS)
    .eq('slug', slug)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal memuat undangan: ${error.message}`);
  }
  if (!wedding) notFound();

  const title = draftTitle(wedding.content);
  const when = formatDateISO(wedding.content?.dateISO);
  const published = wedding.status === 'published';

  return (
    <>
      <SiteHeader email={claims.email} />
      <main>
        <p className="small" style={{ marginBottom: '0.75rem' }}>
          <Link href="/dashboard">← Semua undangan</Link>
        </p>

        <div className="page-head">
          <div>
            <p className="eyebrow">Undangan</p>
            <h1>{title}</h1>
          </div>
          <span className={`badge ${wedding.status}`}>{published ? 'terbit' : 'draf'}</span>
        </div>

        <div className="manage-grid">
          <section className="card stack" style={{ gap: '1rem' }}>
            <div className="draft-meta">
              <code className="slug">{wedding.slug}</code>
              <span>{designName(wedding.design)}</span>
              {when ? <span>{when}</span> : null}
            </div>

            {published ? (
              <div className="stack" style={{ gap: '0.75rem' }}>
                <h2>Sudah tayang</h2>
                <p className="muted" style={{ margin: 0 }}>
                  Undangan Anda dapat dibagikan di <code className="slug">/{wedding.slug}</code>.
                  Konten undangan masih bisa diedit kapan saja.
                </p>
                <div className="hero-actions" style={{ margin: 0 }}>
                  <Link className="button" href={`/${wedding.slug}`} target="_blank" rel="noreferrer">
                    Lihat undangan
                  </Link>
                  <Link className="button secondary" href={`/build/${wedding.id}`}>
                    Edit konten
                  </Link>
                  <Link className="button secondary" href={`/manage/${wedding.slug}/kirim`}>
                    Kirim undangan
                  </Link>
                </div>
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.75rem' }}>
                <h2>Siap diterbitkan?</h2>
                <p className="muted" style={{ margin: 0 }}>
                  Undangan tetap privat sampai diterbitkan. Pratinjau dulu — semua yang tampil
                  akan sama seperti yang dilihat tamu.
                </p>
                <div className="hero-actions" style={{ margin: 0 }}>
                  <Link
                    className="button secondary"
                    href={`/preview/${wedding.id}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Pratinjau undangan
                  </Link>
                  <Link className="button secondary" href={`/build/${wedding.id}`}>
                    Terus mengedit
                  </Link>
                </div>
              </div>
            )}
          </section>

          {!published ? (
            <section className="card">
              <div className="section-title">
                <h2>Terbitkan</h2>
                <span>Gratis</span>
              </div>
              <PublishForm invitationId={wedding.id} />
              <Link
                className="button secondary"
                href={`/preview/${wedding.id}`}
                target="_blank"
                rel="noreferrer"
              >
                Pratinjau undangan
              </Link>
            </section>
          ) : (
            <section className="card">
              <div className="section-title">
                <h2>Bagikan &amp; detail</h2>
                <span>Tautan tidak terdaftar</span>
              </div>
              <p className="inline-note" style={{ margin: 0 }}>
                Diterbitkan{' '}
                {wedding.published_at
                  ? new Date(wedding.published_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  : 'baru saja'}
                . Tautan ini tidak terdaftar; bagikan hanya kepada tamu Anda.
              </p>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
