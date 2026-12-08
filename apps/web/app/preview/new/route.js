// Public invitation preview.
//
// GET /preview/new?design=01-editorial-mocha&bride=Amara&groom=Dewa&date=2027-03-13&time=10:00
//
// Generates a complete invitation HTML page from the query string using the
// same WedCore pipeline as the published site. No auth: it only personalizes
// the public template with form values the caller typed in their own
// browser — nothing private is read. Invalid/missing values fall back to the
// design's placeholder content (empty names become Partner 1/Partner 2).
import { NextResponse } from 'next/server';
import { DEFAULT_DESIGN, isDesignId } from '@/lib/designs';
import { buildInvitationHtml } from '@/lib/preview';
import { buildDateISO, normalizeContent, normalizeTextColors } from '@/lib/draft';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function listParam(value) {
  return String(value || '')
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s && /^https?:\/\//i.test(s));
}

function jsonObjectParam(value) {
  try {
    const parsed = JSON.parse(String(value || ''));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function GET(request) {
  const url = new URL(request.url);
  const q = (key) => url.searchParams.get(key) || '';

  const designParam = q('design');
  const design = isDesignId(designParam) ? designParam : DEFAULT_DESIGN;

  const gifts = [1, 2, 3]
    .map((n) => ({
      bank: q(`gift${n}Bank`).trim(),
      name: q(`gift${n}Name`).trim(),
      no: q(`gift${n}No`).trim(),
    }))
    .filter((gift) => gift.bank && gift.no);

  const hasEventParams = [1, 2].some((n) =>
    ['Title', 'Time', 'Venue', 'Address', 'Map'].some((k) => q(`event${n}${k}`).trim())
  );
  const events = hasEventParams
    ? [1, 2].map((n, i) => ({
        title: q(`event${n}Title`).trim() || (i === 0 ? 'Pemberkatan Nikah' : 'Resepsi'),
        time: q(`event${n}Time`).trim(),
        venue: q(`event${n}Venue`).trim(),
        address: q(`event${n}Address`).trim(),
        map: q(`event${n}Map`).trim(),
      }))
    : undefined;

  const content = normalizeContent({
    version: 1,
    names: [q('bride').trim() || 'Partner 1', q('groom').trim() || 'Partner 2'],
    nicknames: [q('brideNick').trim(), q('groomNick').trim()],
    dateISO: buildDateISO(q('date'), q('time') || '10:00'),
    venue: { name: q('venueName'), address: q('venueAddress'), mapsUrl: q('venueMaps') },
    schedule: { ceremony: q('ceremony'), reception: q('reception') },
    ...(events ? { events } : {}),
    dress: { en: q('dressEn'), id: q('dressId') },
  story: {
    en: q('storyEn').split('\n').map((s) => s.trim()).filter(Boolean),
    id: q('storyId').split('\n').map((s) => s.trim()).filter(Boolean),
    titleEn: q('storyTitleEn').split('\n').map((s) => s.trim()),
    titleId: q('storyTitleId').split('\n').map((s) => s.trim()),
  },
    captions: {
      en: q('capsEn').split('\n').map((s) => s.trim()).filter(Boolean),
      id: q('capsId').split('\n').map((s) => s.trim()).filter(Boolean),
    },
    gifts,
    video: { link: q('videoLink'), src: q('videoSrc') },
    music: { url: q('musicUrl') },
    host: q('host'),
    locale: q('locale') === 'en' ? 'en' : 'id',
    slideshowBg: q('slideshowBg') === '1',
    textColors: normalizeTextColors(jsonObjectParam(q('textColors'))),
    text: {
      hero: {
        en: { h: q('heroHEn'), hp: q('heroHPEn') },
        id: { h: q('heroHId'), hp: q('heroHPId') },
      },
      intro: {
        en: { h: q('introHEn'), p: q('introPEn') },
        id: { h: q('introHId'), p: q('introPId') },
      },
      giftMessage: { en: q('giftMessageEn'), id: q('giftMessageId') },
    },
    couple: {
      man: {
        en: { p: q('manPEn'), parents: q('manFEn') },
        id: { p: q('manPId'), parents: q('manFId') },
      },
      woman: {
        en: { p: q('womanPEn'), parents: q('womanFEn') },
        id: { p: q('womanPId'), parents: q('womanFId') },
      },
    },
    photos: {
      cover: q('cover'),
      man: q('man'),
      woman: q('woman'),
      hero: q('hero'),
      story: listParam(q('storyPhotos')),
      album: listParam(q('albumPhotos')),
    },
  });

  const html = buildInvitationHtml({ design, content, slug: 'preview', preview: true });
  const editable = url.searchParams.get('edit') === '1';

  const EDIT_SCRIPT = `
<script>
(function () {
  'use strict';

  // Only wire editing when embedded inside the studio editor (/build/{id}).
  // When /preview/new is opened stand-alone (e.g. "Buka penuh"), it stays a
  // read-only preview — no dead buttons, no orphaned messages.
  if (window.parent === window) return;

  var css =
    '.ed{outline:2px dashed transparent;outline-offset:2px;border-radius:4px;transition:outline-color .15s}' +
    '.ed:hover{outline-color:rgba(255,255,255,.35)}' +
    '.ed:focus{outline-color:rgba(255,255,255,.55)}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // Map from the design's data-t key to the studio form field name.
  var keys = {
    h: 'heroHId',
    hp: 'heroHPId',
    introH: 'introHId',
    introP: 'introPId',
    manP: 'manPId',
    manF: 'manFId',
    womanP: 'womanPId',
    womanF: 'womanFId',
    d: 'dressId',
    gfp: 'giftMessageId',
  };

  // Per-text colours are saved as hex strings in content.textColors. The
  // normalizer on the server has already dropped anything that is not a safe
  // #rrggbb value, so this object is safe to embed in the injected script.
  var colorKeys = {
    h: 1, hp: 1, introH: 1, introP: 1,
    manP: 1, manF: 1, womanP: 1, womanF: 1,
    d: 1, gfp: 1,
  };
  var colorLabels = {
    h: 'Warna judul undangan',
    hp: 'Warna subjudul undangan',
    introH: 'Warna judul sambutan',
    introP: 'Warna isi sambutan',
    manP: 'Warna kisah mempelai pria',
    manF: 'Warna orang tua mempelai pria',
    womanP: 'Warna kisah mempelai wanita',
    womanF: 'Warna orang tua mempelai wanita',
    d: 'Warna busana',
    gfp: 'Warna pesan hadiah',
  };
  var initialColors = ${JSON.stringify(content.textColors)};

  var post = function (message) {
    try { parent.postMessage(message, '*'); } catch (_) {}
  };

  var colorCss =
    '.ed-color{position:absolute;top:-.45rem;right:-.45rem;z-index:30;width:1.35rem;height:1.35rem;' +
    'padding:0;border:1px solid rgba(255,255,255,.85);border-radius:999px;background:#fff;cursor:pointer;' +
    'box-shadow:0 2px 8px rgba(0,0,0,.4)}' +
    '.ed-color::-webkit-color-swatch-wrapper{padding:2px}' +
    '.ed-color::-webkit-color-swatch{border:0;border-radius:999px}' +
    '.ed-color::-moz-color-swatch{border:0;border-radius:999px}';
  var colorStyle = document.createElement('style');
  colorStyle.textContent = colorCss;
  document.head.appendChild(colorStyle);

  function isColorKey(key) {
    var k = String(key || '');
    if (Object.prototype.hasOwnProperty.call(colorKeys, k)) return true;
    var m = k.match(/^(sp|cp)\\.(\\d+)$/);
    return Boolean(m && Number(m[2]) <= 19);
  }

  function colorLabel(key) {
    if (colorLabels[key]) return colorLabels[key];
    var m = String(key).match(/^(sp|cp)\\.(\\d+)$/);
    if (m) return (m[1] === 'cp' ? 'Warna judul cerita ' : 'Warna cerita ') + (Number(m[2]) + 1);
    return 'Warna teks';
  }

  function colorElements(key) {
    var els = [];
    var indexed = String(key).match(/^(sp|cp)\\.(\\d+)$/);
    if (indexed) {
      var el = document.querySelectorAll('.' + indexed[1])[Number(indexed[2])];
      if (el) els.push(el);
    } else {
      document.querySelectorAll('[data-t="' + key + '"]').forEach(function (el) {
        els.push(el);
      });
    }
    return els;
  }

  function applyColor(key, value) {
    var color = String(value || '').trim();
    if (!isColorKey(key) || !/^#[0-9a-f]{6}$/i.test(color)) return;
    color = color.toLowerCase();
    colorElements(key).forEach(function (el) {
      el.style.setProperty('color', color, 'important');
    });
    document.querySelectorAll('.ed-color[data-color-key="' + key + '"]').forEach(function (input) {
      input.value = color;
    });
  }

  function addColorControl(el, key) {
    if (!el || !isColorKey(key) || el.querySelector('.ed-color')) return;
    if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
    var input = document.createElement('input');
    input.type = 'color';
    input.className = 'ed-color';
    input.value = initialColors[key] || '#000000';
    input.setAttribute('data-color-key', key);
    var label = colorLabel(key);
    input.setAttribute('aria-label', label);
    input.title = label;
    ['pointerdown', 'mousedown', 'click', 'dblclick', 'keydown'].forEach(function (type) {
      input.addEventListener(type, function (e) {
        e.stopPropagation();
      });
    });
    input.addEventListener('input', function (e) {
      e.stopPropagation();
      applyColor(key, input.value);
      post({ type: 'wed:color', key: key, value: input.value });
    });
    el.appendChild(input);
    if (initialColors[key]) applyColor(key, initialColors[key]);
  }

  document.querySelectorAll('[data-t]').forEach(function (el) {
    var key = el.getAttribute('data-t');
    var field = keys[key];
    if (!field) return;
    if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.contentEditable = 'plaintext-only';
    el.classList.add('ed');
    el.addEventListener('input', function () {
      post({ type: 'wed:text', field: field, value: el.innerText.trim() });
    });
    addColorControl(el, key);
  });

  // Story beats: .sp (paragraph) and .cp (caption) are created at runtime,
  // in document order — the same order as the story/captions lists.
  var wireIndexed = function (selector, field, prefix) {
    var i = 0;
    document.querySelectorAll(selector).forEach(function (el) {
      var index = i;
      var key = prefix + '.' + index;
      i += 1;
      if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.contentEditable = 'plaintext-only';
      el.classList.add('ed');
      el.addEventListener('input', function () {
        post({ type: 'wed:list-item', field: field, index: index, value: el.innerText.trim() });
      });
      addColorControl(el, key);
    });
  };
  wireIndexed('.sp', 'storyId', 'sp');
  wireIndexed('.cp', 'capsId', 'cp');
  wireIndexed('.stitle', 'storyTitleId', 'st');

  // ── Photo slots: overlay a "Ganti foto" button on every slot; clicking
  //    picks a file and posts it to the parent (structured clone). ──
  var overlayCss =
    '.ed-photo{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:20;' +
    'border:1px dashed rgba(255,255,255,.7);background:rgba(0,0,0,.5);backdrop-filter:blur(2px);' +
    'color:#fff;font:inherit;font-size:.78rem;padding:.45rem .85rem;border-radius:999px;cursor:pointer;' +
    'transition:background .15s;text-align:center;white-space:nowrap}' +
    '.ed-photo:hover{background:rgba(0,0,0,.7)}' +
    '.ed-photo[disabled]{opacity:.7;cursor:progress}';
  var style2 = document.createElement('style');
  style2.textContent = overlayCss;
  document.head.appendChild(style2);

  function slotLabel(slot) {
    if (slot === 'cover') return 'Ganti foto cover';
    if (slot === 'man') return 'Ganti foto mempelai pria';
    if (slot === 'woman') return 'Ganti foto mempelai wanita';
    if (slot === 'hero') return 'Ganti foto hero';
    if (slot === 'video') return 'Ganti video';
    if (slot === 'music') return 'Ganti musik';
    var m = slot.match(/^story(\\d+)$/);
    if (m) return 'Ganti foto cerita ' + (Number(m[1]) + 1);
    m = slot.match(/^album(\\d+)$/);
    if (m) return 'Ganti foto album ' + (Number(m[1]) + 1);
    return 'Ganti foto ' + slot;
  }

  var slots = [];
  // slot -> [elements]. Kept so an uploaded photo can be applied in place
  // without a reload, even for designs whose story/album DOM differs.
  var photoTargets = Object.create(null);
  function addPhotoTarget(el, slot) {
    if (!el) return;
    var list = photoTargets[slot] || (photoTargets[slot] = []);
    if (list.indexOf(el) !== -1) return;
    list.push(el);
    slots.push({ el: el, slot: slot });
  }

  document.querySelectorAll('[data-photo="man"]').forEach(function (el) {
    addPhotoTarget(el, 'man');
  });
  document.querySelectorAll('[data-photo="woman"]').forEach(function (el) {
    addPhotoTarget(el, 'woman');
  });
  var cover = document.getElementById('cover');
  if (cover) addPhotoTarget(cover, 'cover');
  document.querySelectorAll('.arch').forEach(function (el) {
    addPhotoTarget(el, 'hero');
  });

  // Story cards: designs render different inner wrappers, so pick the visual
  // child when present and fall back to the card itself.
  var storyInner = '.card, .story-img, .slide-img, .tl-img, .pcard';
  document.querySelectorAll('#track > *').forEach(function (child, i) {
    var el = child.querySelector(storyInner) || child;
    addPhotoTarget(el, 'story' + i);
  });
  // Album cards: use the card element itself.
  document.querySelectorAll('#mas > *').forEach(function (el, i) {
    addPhotoTarget(el, 'album' + i);
  });
  // Open-invitation design: its gallery buttons are album slots.
  document.querySelectorAll('.gr > button').forEach(function (el, i) {
    addPhotoTarget(el, 'album' + i);
  });

  var postBack = function (m) {
    try { parent.postMessage(m, '*'); } catch (_) {}
  };

  // Reveal the invitation without requiring the "Open invitation" tap:
  // mirror exactly what the real guest button does (remove scroll lock +
  // slide the cover up), so the editor preview shows the real content
  // immediately while the button keeps working for the visitor.
  var mainManaged = !!(document.getElementById('main') && document.getElementById('main').hasAttribute('hidden'));
  function revealAll(open) {
    // Force-reveal scroll-animated sections so the editor preview shows
    // every element (designs use .rv/.in, .reveal/.show, [data-reveal], etc.).
    document.querySelectorAll('.rv, .reveal, [data-reveal], .fade-up, .fade-in').forEach(function (el) {
      if (open) { el.classList.add('in'); el.classList.add('show'); el.classList.add('visible'); el.style.opacity = '1'; el.style.transform = 'none'; }
      else { el.classList.remove('in'); el.classList.remove('show'); el.classList.remove('visible'); el.style.opacity = ''; el.style.transform = ''; }
    });
  }
  function revealCover(open) {
    var cover = document.getElementById('cover');
    var main = document.getElementById('main');
    if (open) {
      document.body.classList.remove('locked');
      document.body.style.overflow = '';
      if (cover) { cover.style.transition = 'none'; cover.classList.add('open'); cover.classList.add('go'); }
      if (main) { main.hidden = false; main.classList.add('in'); }
      revealAll(true);
    } else {
      document.body.classList.add('locked');
      document.body.style.overflow = 'hidden';
      if (cover) { cover.style.transition = ''; cover.classList.remove('open'); cover.classList.remove('go'); }
      if (mainManaged && main) { main.hidden = true; main.classList.remove('in'); }
      revealAll(false);
    }
  }
  try { revealCover(true); } catch (e) {}

  // Let the editor toggle cover vs. invitation without a reload:
  // posts { type:'wed:toggle-cover' } from the parent; we flip it here.
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.type !== 'wed:toggle-cover') return;
    var cover = document.getElementById('cover');
    if (!cover) return;
    var isOpen = cover.classList.contains('open') || cover.classList.contains('go');
    revealCover(!isOpen);
  });

  // The parent echoes colour changes so every swatch for the same key stays
  // in sync (a key can match more than one element in a design).
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.type !== 'wed:color-apply') return;
    applyColor(m.key, m.value);
  });

  // Compress a photo in place: cap longest edge, re-encode as WebP/JPEG with
  // decreasing quality until it fits under maxBytes (4 MB). GIFs pass through.
  var compressImage = function (file, maxBytes) {
    var MAX_DIM = 2560;
    return new Promise(function (resolve) {
      if (!file || String(file.type || '').indexOf('image/') !== 0 || file.type === 'image/gif' || !window.createImageBitmap) {
        resolve(file);
        return;
      }
      if (file.size <= maxBytes) {
        resolve(file);
        return;
      }
      createImageBitmap(file).then(function (bitmap) {
        try {
          var scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height));
          var w = Math.max(1, Math.round(bitmap.width * scale));
          var h = Math.max(1, Math.round(bitmap.height * scale));
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
          if (bitmap.close) bitmap.close();
          var type = /png|webp/i.test(file.type) ? 'image/webp' : 'image/jpeg';
          var step = function (q) {
            canvas.toBlob(function (blob) {
              if (!blob) {
                resolve(file);
                return;
              }
              if (blob.size <= maxBytes || q <= 0.25) {
                var base = (file.name || 'foto');
                var dot = base.lastIndexOf('.');
                if (dot > 0) base = base.slice(0, dot);
                var ext = type === 'image/webp' ? 'webp' : 'jpg';
                resolve(new File([blob], base + '.' + ext, { type: type, lastModified: Date.now() }));
              } else {
                step(q - 0.12);
              }
            }, type, q);
          };
          step(0.9);
        } catch (e) {
          resolve(file);
        }
      }, function () {
        resolve(file);
      });
    });
  };

  slots.forEach(function (entry) {
    var el = entry.el;
    var slot = entry.slot;
    el.style.position = 'relative';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ed-photo';
    btn.textContent = slotLabel(slot);
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (input.parentNode) input.parentNode.removeChild(input);
        if (!f) return;
        btn.textContent = 'Mengompres…';
        btn.disabled = true;
        compressImage(f, 4 * 1024 * 1024).then(function (compressed) {
          btn.textContent = 'Mengunggah…';
          postBack({ type: 'wed:pick', slot: slot, file: compressed });
        });
      });
      document.body.appendChild(input);
      input.click();
      // If the user cancels the picker, clean up after a pause.
      window.setTimeout(function () {
        if (input.parentNode) input.parentNode.removeChild(input);
      }, 60000);
    });
    el.appendChild(btn);
  });

  // Parent answers with wed:upload-result - show it as a transient toast.
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.type !== 'wed:upload-result') return;
    var toast = document.createElement('div');
    toast.textContent = m.ok ? 'Foto terganti ✓' : (m.error || 'Gagal mengunggah foto');
    toast.style.cssText =
      'position:fixed;left:50%;transform:translateX(-50%);bottom:1.25rem;z-index:99;color:#fff;' +
      'padding:.55rem 1.15rem;border-radius:999px;font:inherit;font-size:.875rem;' +
      'box-shadow:0 10px 30px rgba(0,0,0,.35);background:' + (m.ok ? '#2f5d45' : '#9b2c2c') + ';';
    document.body.appendChild(toast);
    window.setTimeout(function () { toast.remove(); }, 3200);
  });

  // Instant photo application: swap the visual in place, no page reload.
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.type !== 'wed:photo-apply' || !m.slot) return;
    var url = m.url || '';
    var slot = m.slot;

    var clearSlot = function (el, imgSelector) {
      el.classList.remove('has-photo');
      el.style.backgroundImage = '';
      var img = el.querySelector(imgSelector);
      if (img) img.parentNode.removeChild(img);
    };

    if (slot === 'cover') {
      var coverEl = document.getElementById('cover');
      if (!coverEl) return;
      if (!url) {
        var bg = coverEl.querySelector('.cover-bg');
        if (bg) bg.parentNode.removeChild(bg);
        return;
      }
      var bgEl = coverEl.querySelector('.cover-bg');
      if (!bgEl) {
        bgEl = document.createElement('div');
        bgEl.className = 'cover-bg';
        bgEl.setAttribute('aria-hidden', 'true');
        coverEl.insertBefore(bgEl, coverEl.firstChild);
      }
      bgEl.style.backgroundImage = "url('" + url + "')";
      coverEl.classList.add('has-photo');
      return;
    }

    if (slot === 'video') {
      var existingVideo = document.querySelector('#vid video');
      if (existingVideo) {
        if (url) {
          existingVideo.src = url;
          existingVideo.load();
        }
        return;
      }
      if (url) location.reload(); // no player yet — reload once to inject it
      return;
    }

    // Use the element list captured when the overlays were built, so this works
    // for every design's story/album markup (not just .slide > .card/.frame).
    var targets = photoTargets[slot] || [];

    if (slot === 'man' || slot === 'woman' || slot === 'hero') {
      targets.forEach(function (el) {
        if (!url) { clearSlot(el, 'img'); return; }
        el.classList.add('has-photo');
        el.style.backgroundImage = "url('" + url + "')";
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
      });
      if (!targets.length) postBack({ type: 'wed:photo-missing', slot: slot, url: url });
      return;
    }

    targets.forEach(function (el) {
      if (!url) { clearSlot(el, 'img'); return; }
      var img = el.querySelector('img');
      if (!img) {
        img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        el.appendChild(img);
      }
      img.src = url;
    });
    // The slot has no rendered element in this design/DOM state (e.g. a photo
    // added beyond the current gallery) — the parent must rebuild the preview
    // so the new image actually appears.
    if (!targets.length) postBack({ type: 'wed:photo-missing', slot: slot, url: url });
  });
})();
</script>`;

  if (editable) {
    html.html = html.html.replace(/<\/body>/i, () => EDIT_SCRIPT + '\n</body>');
  }

  return new NextResponse(html.html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'private, no-store',
    },
  });
}
