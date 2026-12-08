'use client';

import { useRef, useState, useTransition } from 'react';
import { prepareAssetUpload, saveAssetUrl, removeAsset } from '@/app/actions/photos';
import { compressImage } from '@/lib/image';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
// Allow a larger raw image to be picked; we compress/resize it before upload.
const MAX_IMAGE_PICK_BYTES = 40 * 1024 * 1024;

function fmtBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

export default function AssetUpload({
  weddingId,
  slot,
  label,
  kind = 'image',
  currentUrl,
  onUploaded,
  onCompressed,
}) {
  const [picked, setPicked] = useState(null);
  const [localPreview, setLocalPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, startTransition] = useTransition();
  const [status, setStatus] = useState(''); // '', 'compressing', 'uploading'
  const [result, setResult] = useState(null); // { before, after, name }
  const fileRef = useRef(null);

  const onFileChange = (event) => {
    const file = event.target.files?.[0];
    setError('');
    setResult(null);
    setStatus('');
    if (!file) {
      setPicked(null);
      setLocalPreview('');
      return;
    }
    setPicked(file);
    setLocalPreview(kind === 'image' ? URL.createObjectURL(file) : '');
  };

  /**
   * Send the file straight to Supabase Storage with a server-issued signed URL.
   * A Server Action cannot carry a full song (Vercel caps action bodies at
   * 4.5 MB), so only metadata crosses the action boundary.
   */
  const uploadDirect = async (file) => {
    const meta = new FormData();
    meta.set('id', weddingId);
    meta.set('slot', slot);
    meta.set('fileName', file.name);
    meta.set('fileType', file.type || '');
    meta.set('fileSize', String(file.size));

    const prepared = await prepareAssetUpload(null, meta);
    if (!prepared?.ok) {
      throw new Error(prepared?.error || 'Gagal menyiapkan unggahan. Coba lagi.');
    }

    // Mirrors storage-js uploadToSignedUrl: multipart body with the blob under
    // an empty field name plus the cacheControl field.
    const body = new FormData();
    body.append('cacheControl', '3600');
    body.append('', file, file.name);

    const response = await fetch(prepared.signedUrl, {
      method: 'PUT',
      headers: { 'x-upsert': 'false' },
      body,
    });
    if (!response.ok) {
      throw new Error('Gagal mengirim berkas ke penyimpanan. Coba lagi.');
    }

    const save = new FormData();
    save.set('id', weddingId);
    save.set('slot', slot);
    save.set('url', prepared.url);
    const saved = await saveAssetUrl(null, save);
    if (!saved?.ok) {
      throw new Error(saved?.error || 'Gagal menyimpan tautan berkas. Coba lagi.');
    }
    return saved.url;
  };

  const upload = () => {
    if (!picked) return;
    setError('');

    // For video/audio we can only check size (no browser compression here).
    if (kind === 'video' && picked.size > MAX_VIDEO_BYTES) {
      setError('Video lebih besar dari 50 MB.');
      return;
    }
    if (kind === 'audio' && picked.size > MAX_AUDIO_BYTES) {
      setError('Berkas musik lebih besar dari 20 MB.');
      return;
    }
    // Images get compressed/resized before upload; reject only absurdly large raw files.
    if (kind === 'image' && picked.size > MAX_IMAGE_PICK_BYTES) {
      setError('Gambar terlalu besar untuk diproses. Coba foto di bawah 40 MB.');
      return;
    }

    startTransition(async () => {
      try {
        let file = picked;
        let report = null;

        if (kind === 'image') {
          setStatus('compressing');
          const before = picked.size;
          file = await compressImage(picked);
          const after = file.size;
          report = { slot, name: picked.name, before, after };
          setResult(report);
          if (typeof onCompressed === 'function') onCompressed(report);
        }

        setStatus('uploading');
        const maxBytes =
          kind === 'video'
            ? MAX_VIDEO_BYTES
            : kind === 'audio'
              ? MAX_AUDIO_BYTES
              : MAX_IMAGE_BYTES;
        if (file.size > maxBytes) {
          setError(
            kind === 'video'
              ? 'Video lebih besar dari 50 MB.'
              : kind === 'audio'
                ? 'Berkas musik lebih besar dari 20 MB.'
                : 'Gambar masih terlalu besar setelah dikompres. Coba foto lain.'
          );
          setStatus('');
          return;
        }

        const url = await uploadDirect(file);

        setPicked(null);
        setLocalPreview('');
        if (fileRef.current) fileRef.current.value = '';
        onUploaded(slot, url || '');
        setStatus('');
      } catch (cause) {
        // Keep failures inline. An uncaught rejection in an async transition
        // bubbles to the route error boundary and replaces the whole studio.
        setError(cause?.message || 'Gagal mengunggah. Coba lagi.');
        setStatus('');
      }
    });
  };

  const remove = () => {
    setError('');
    startTransition(async () => {
      try {
        const fd = new FormData();
        fd.set('id', weddingId);
        fd.set('slot', slot);
        const result = await removeAsset(null, fd);
        if (!result || !result.ok) {
          setError((result && result.error) || 'Gagal menghapus berkas. Coba lagi.');
          return;
        }
        onUploaded(slot, '');
      } catch {
        setError('Gagal menghapus berkas. Coba lagi.');
      }
    });
  };

  const previewSrc = localPreview || currentUrl || '';
  const savedPct = result && result.before > 0
    ? Math.max(0, Math.round((1 - result.after / result.before) * 100))
    : 0;

  return (
    <div className="asset-upload">
      <div className="asset-upload-info">
        <span className="asset-upload-label">{label}</span>
        {previewSrc ? (
          kind === 'image' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="asset-upload-thumb" src={previewSrc} alt="" />
          ) : (
            <span className="inline-note" style={{ margin: 0 }}>
              {kind === 'audio' ? 'Musik tersimpan' : 'Video tersimpan'}
            </span>
          )
        ) : (
          <span className="inline-note" style={{ margin: 0, opacity: 0.65 }}>
            Belum ada yang diunggah
          </span>
        )}
      </div>

      <div className="asset-upload-actions">
        <label className="asset-pick">
          <input
            ref={fileRef}
            className="asset-file"
            type="file"
            accept={
              kind === 'image'
                ? 'image/*'
                : kind === 'audio'
                  ? 'audio/*,.mp3,.m4a,.aac,.ogg,.oga,.opus,.flac,.wav,.webm'
                  : 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov'
            }
            onChange={onFileChange}
          />
          {picked
            ? picked.name.slice(0, 40)
            : kind === 'image'
              ? 'Pilih foto...'
              : kind === 'audio'
                ? 'Pilih berkas musik...'
                : 'Pilih video...'}
        </label>
        <button
          className="button small secondary"
          type="button"
          onClick={upload}
          disabled={busy || !picked}
        >
          {busy
            ? (status === 'compressing' ? 'Mengompres...' : 'Mengunggah...')
            : 'Unggah'}
        </button>
      </div>

      {busy && status === 'compressing' ? (
        <p className="inline-note" style={{ margin: 0 }}>
          Mengompres foto...
        </p>
      ) : null}

      {result ? (
        <p className="inline-note" style={{ margin: 0 }}>
          {fmtBytes(result.before)} → {fmtBytes(result.after)}
          {savedPct > 0 ? ` (hemat ${savedPct}%)` : ' (sudah optimal)'}
        </p>
      ) : null}

      {error ? <p className="field-error" style={{ margin: 0 }}>{error}</p> : null}

      {currentUrl ? (
        <button className="link-button asset-remove" type="button" onClick={remove} disabled={busy}>
          {busy ? 'Menghapus...' : 'Hapus'}
        </button>
      ) : null}
    </div>
  );
}
