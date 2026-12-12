/* Huso Video — reklamsız YouTube veb tətbiqi (Piped / Invidious API ilə) */
(() => {
'use strict';

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem('hv_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hv_' + k, JSON.stringify(v)); } catch (e) {} },
};

const DEF = { region: 'AZ', sb: true, quality: 'auto', audio: false, speed: 1, autoplay: true, custom: '' };
const S = Object.assign({}, DEF, LS.get('settings', {}));
const saveS = () => LS.set('settings', S);

// ---------- Serverlər ----------
const PIPED = [
  'https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de', 'https://api.piped.private.coffee',
  'https://pipedapi.leptons.xyz', 'https://pipedapi.nosebs.ru', 'https://piped-api.lunar.icu',
  'https://pipedapi.r4fo.com', 'https://pipedapi.reallyaweso.me', 'https://pipedapi.drgns.space',
];
const INV = [
  'https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://yewtu.be', 'https://invidious.f5.si',
  'https://inv.tux.pizza', 'https://invidious.privacyredirect.com', 'https://iv.melmac.space', 'https://invidious.jing.rocks',
];

function servers() {
  const extra = LS.get('discovered', { piped: [], inv: [] });
  const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i);
  let list = [
    ...uniq([...PIPED, ...extra.piped]).map(b => ({ kind: 'piped', base: b })),
    ...uniq([...INV, ...extra.inv]).map(b => ({ kind: 'inv', base: b })),
  ];
  const c = (S.custom || '').trim().replace(/\/+$/, '');
  if (c) list.unshift({ kind: /piped/i.test(c) ? 'piped' : 'inv', base: c });
  const good = LS.get('good', null);
  if (good) list.sort((a, b) => (b.base === good) - (a.base === good));
  return list;
}

function discover() {
  const last = LS.get('discoveredAt', 0);
  if (Date.now() - last < 864e5) return;
  LS.set('discoveredAt', Date.now());
  const out = LS.get('discovered', { piped: [], inv: [] });
  getJSON('https://piped-instances.kavin.rocks/', 8000).then(a => {
    if (Array.isArray(a)) out.piped = a.filter(x => x && x.api_url && x.up_to_date !== false).map(x => x.api_url.replace(/\/+$/, '')).slice(0, 15);
    LS.set('discovered', out);
  }).catch(() => {});
  getJSON('https://api.invidious.io/instances.json?sort_by=health', 8000).then(a => {
    if (Array.isArray(a)) out.inv = a.filter(x => x[1] && x[1].api && x[1].cors && x[1].type === 'https').map(x => x[1].uri.replace(/\/+$/, '')).slice(0, 15);
    LS.set('discovered', out);
  }).catch(() => {});
}

function getJSON(url, ms) {
  const ctl = window.AbortController ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), ms || 9000);
  return fetch(url, ctl ? { signal: ctl.signal } : {}).then(r => {
    clearTimeout(t);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }, e => { clearTimeout(t); throw e; });
}

// ---------- API adapterləri ----------
const idFromUrl = u => { const m = /[?&]v=([\w-]{11})/.exec(u || ''); return m ? m[1] : null; };
const pItem = s => ({ id: idFromUrl(s.url), title: s.title, author: s.uploaderName, dur: s.duration, views: s.views, when: s.uploadedDate, live: s.duration === -1 });
const iItem = v => ({ id: v.videoId, title: v.title, author: v.author, dur: v.lengthSeconds, views: v.viewCount, when: v.publishedText, live: !!v.liveNow });
const okItems = a => (a || []).filter(x => x && x.id && x.title);

function htmlToText(h) {
  const d = document.createElement('div');
  d.innerHTML = String(h || '').replace(/<br\s*\/?>/gi, '\n');
  return d.textContent;
}

const API = {
  piped: {
    trending: b => getJSON(b + '/trending?region=' + S.region).then(a => ({ items: okItems((a || []).map(pItem)) })),
    search(b, q, np) {
      const url = np ? b + '/nextpage/search?q=' + encodeURIComponent(q) + '&filter=videos&nextpage=' + encodeURIComponent(np)
                     : b + '/search?q=' + encodeURIComponent(q) + '&filter=videos';
      return getJSON(url).then(d => ({
        items: okItems((d.items || []).filter(s => s.type === 'stream').map(pItem)),
        more: d.nextpage ? () => API.piped.search(b, q, d.nextpage) : null,
      }));
    },
    video: (b, id) => getJSON(b + '/streams/' + id, 12000).then(d => {
      if (d.error) throw new Error(d.error);
      const audio = (d.audioStreams || []).filter(s => /audio\/mp4/.test(s.mimeType) && s.url).sort((x, y) => (y.bitrate || 0) - (x.bitrate || 0));
      return {
        id, title: d.title, author: d.uploader, authorId: (d.uploaderUrl || '').split('/').pop(),
        views: d.views, likes: d.likes, when: d.uploadDate, desc: htmlToText(d.description), live: !!d.livestream,
        hls: d.hls || null,
        muxed: (d.videoStreams || []).filter(s => !s.videoOnly && s.url).map(s => ({ url: s.url, q: parseInt(s.quality, 10) || 0, label: s.quality })),
        audio: audio.length ? audio[0].url : null,
        related: okItems((d.relatedStreams || []).filter(s => !s.type || s.type === 'stream').map(pItem)),
      };
    }),
  },
  inv: {
    trending: b => getJSON(b + '/api/v1/trending?region=' + S.region).then(a => ({ items: okItems((a || []).filter(v => v.type === 'video' || v.videoId).map(iItem)) })),
    search(b, q, page) {
      page = page || 1;
      return getJSON(b + '/api/v1/search?type=video&q=' + encodeURIComponent(q) + '&page=' + page).then(a => {
        const items = okItems((a || []).filter(v => v.type === 'video').map(iItem));
        return { items, more: items.length ? () => API.inv.search(b, q, page + 1) : null };
      });
    },
    video: (b, id) => getJSON(b + '/api/v1/videos/' + id + '?local=true', 12000).then(d => {
      if (d.error) throw new Error(d.error);
      const abs = u => (!u ? null : /^https?:/.test(u) ? u : b + u);
      const audio = (d.adaptiveFormats || []).filter(f => /^audio\/mp4/.test(f.type)).sort((x, y) => (+y.bitrate || 0) - (+x.bitrate || 0));
      return {
        id, title: d.title, author: d.author, authorId: d.authorId,
        views: d.viewCount, likes: d.likeCount, when: d.publishedText, desc: d.description || '', live: !!d.liveNow,
        hls: abs(d.hlsUrl),
        muxed: (d.formatStreams || []).map(f => ({ url: abs(f.url), q: parseInt(f.qualityLabel || f.resolution, 10) || 0, label: f.qualityLabel || f.resolution })),
        audio: audio.length ? abs(audio[0].url) : null,
        related: okItems((d.recommendedVideos || []).map(iItem)),
      };
    }),
  },
};

// Hər əməliyyatı növbə ilə serverlərdə sınayır, işləyəni yadda saxlayır
async function call(op, ...args) {
  const list = servers();
  let lastErr = null;
  for (const s of list) {
    try {
      const r = await API[s.kind][op](s.base, ...args);
      const empty = op === 'video' ? !(r.hls || r.muxed.length || r.audio) : !r.items.length;
      if (empty) throw new Error('boş cavab');
      LS.set('good', s.base);
      r.server = s.base;
      return r;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('server yoxdur');
}

// ---------- Köməkçilər ----------
const thumb = id => 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
const big = id => 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
function fmtDur(s) {
  s = Math.round(+s || 0); if (s <= 0) return '';
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
}
function fmtViews(n) {
  n = +n; if (!(n >= 0)) return '';
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.0', '') + ' mlrd';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + ' mln';
  if (n >= 1e3) return Math.round(n / 1e3) + ' min';
  return String(n);
}
let toastT = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2000);
}
const status = (html) => { $('#status').innerHTML = html || ''; };
const spinner = () => status('<div class="spin"></div>');

function card(v) {
  const meta = [esc(v.author), v.views >= 0 ? fmtViews(v.views) + ' baxış' : '', esc(v.when || '')].filter(Boolean).join(' · ');
  const dur = v.live ? '<span class="dur live">CANLI</span>' : (fmtDur(v.dur) ? '<span class="dur">' + fmtDur(v.dur) + '</span>' : '');
  return '<a class="card" href="#v=' + esc(v.id) + '"><div class="thumb"><img loading="lazy" referrerpolicy="no-referrer" src="' + thumb(esc(v.id)) + '" alt="">' + dur +
    '</div><div class="ct">' + esc(v.title) + '</div><div class="cm">' + meta + '</div></a>';
}
const slim = v => ({ id: v.id, title: v.title, author: v.author, dur: v.dur, views: v.views, when: v.when, live: v.live });

// ---------- Siyahı görünüşləri ----------
let moreFn = null, viewToken = 0;

function showList(items, append) {
  const l = $('#list');
  l.innerHTML = (append ? l.innerHTML : '') + items.map(card).join('');
}
function setMore(fn, token) {
  moreFn = fn;
  $('#more').classList.toggle('hidden', !fn);
  $('#more').dataset.t = token;
}
$('#more').addEventListener('click', async () => {
  if (!moreFn) return;
  const token = viewToken, fn = moreFn;
  $('#more').textContent = 'Yüklənir…';
  try {
    const r = await fn();
    if (token !== viewToken) return;
    showList(r.items, true); setMore(r.more, token);
  } catch (e) { toast('Yüklənmədi'); }
  $('#more').textContent = 'Daha çox';
});

function resetMain(tab) {
  viewToken++;
  stopPlayer();
  $('#watch').classList.add('hidden');
  $('#vinfo').innerHTML = '';
  $('#settings').classList.add('hidden');
  $('#list').classList.remove('hidden');
  $('#list').innerHTML = '';
  setMore(null);
  status('');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  window.scrollTo(0, 0);
}

const FALLBACK_Q = { AZ: 'Azərbaycan', TR: 'Türkiye', RU: 'Россия', US: 'music', GB: 'music', DE: 'Musik' };

async function home() {
  resetMain('home');
  document.title = 'Huso Video';
  const token = viewToken;
  spinner();
  try {
    let r;
    try { r = await call('trending'); } catch (e) {
      r = await call('search', LS.get('lastQ', '') || FALLBACK_Q[S.region] || 'music');
    }
    if (token !== viewToken) return;
    status(''); showList(r.items); setMore(r.more || null, token);
  } catch (e) {
    if (token !== viewToken) return;
    status('Serverlərə qoşulmaq alınmadı. İnterneti yoxlayın və ya bir az sonra yenidən cəhd edin. ' +
      '<button class="chip" id="retry">Yenidən</button>');
    $('#retry').onclick = home;
  }
}

async function search(q) {
  resetMain('');
  $('#q').value = q;
  document.title = q + ' — Huso Video';
  LS.set('lastQ', q);
  const token = viewToken;
  spinner();
  try {
    const r = await call('search', q);
    if (token !== viewToken) return;
    status(''); showList(r.items); setMore(r.more || null, token);
  } catch (e) {
    if (token !== viewToken) return;
    status('Heç nə tapılmadı və ya serverlər cavab vermir.');
  }
}

function localList(key, title, tab) {
  resetMain(tab);
  const items = LS.get(key, []);
  status(items.length ? '' : (key === 'saved' ? 'Hələ heç nə saxlamamısınız. Videonun altında ☆ Saxla düyməsini basın.' : 'Tarixçə boşdur.'));
  $('#list').innerHTML = (items.length ? '<h2 style="grid-column:1/-1">' + esc(title) +
    (key === 'history' ? ' <button class="chip" id="clr" style="float:right">Təmizlə</button>' : '') + '</h2>' : '') + items.map(card).join('');
  const clr = $('#clr');
  if (clr) clr.onclick = () => { LS.set('history', []); localList(key, title, tab); };
}

// ---------- Ayarlar ----------
function settings() {
  resetMain('settings');
  $('#list').classList.add('hidden');
  const el = $('#settings');
  el.classList.remove('hidden');
  const regions = [['AZ', 'Azərbaycan'], ['TR', 'Türkiyə'], ['RU', 'Rusiya'], ['US', 'ABŞ'], ['GB', 'Britaniya'], ['DE', 'Almaniya']];
  const quals = [['auto', 'Avtomatik'], ['1080', '1080p'], ['720', '720p'], ['480', '480p'], ['360', '360p']];
  const opt = (a, v) => a.map(([k, n]) => '<option value="' + k + '"' + (String(v) === k ? ' selected' : '') + '>' + n + '</option>').join('');
  el.innerHTML =
    '<h2>Ayarlar</h2>' +
    '<label class="set"><span>Ölkə<small>Əsas səhifədəki populyar videolar</small></span><select id="s_region">' + opt(regions, S.region) + '</select></label>' +
    '<label class="set"><span>Keyfiyyət</span><select id="s_quality">' + opt(quals, S.quality) + '</select></label>' +
    '<label class="set"><span>SponsorBlock<small>Sponsor, intro, “abunə olun” hissələrini ötür</small></span><input type="checkbox" id="s_sb"' + (S.sb ? ' checked' : '') + '></label>' +
    '<label class="set"><span>Yalnız səs<small>Ekran bağlı olanda da musiqi kimi dinləmək üçün</small></span><input type="checkbox" id="s_audio"' + (S.audio ? ' checked' : '') + '></label>' +
    '<label class="set"><span>Avtomatik növbəti video</span><input type="checkbox" id="s_autoplay"' + (S.autoplay ? ' checked' : '') + '></label>' +
    '<label class="set"><span>Öz serveriniz<small>Piped və ya Invidious API ünvanı (boş qala bilər)</small></span><input type="text" id="s_custom" inputmode="url" placeholder="https://..." value="' + esc(S.custom) + '"></label>' +
    '<div class="set"><span>Server<small id="s_srv">' + esc(LS.get('good', '') || 'hələ seçilməyib') + '</small></span><button class="btn ghost" id="s_reset">Yenidən seç</button></div>' +
    '<p class="note">Reklam yoxdur: videolar YouTube-un özündən yox, açıq mənbəli Piped / Invidious serverləri vasitəsilə gəlir. ' +
    'iPhone-da: Safari → Paylaş → <b>Əsas ekrana əlavə et</b> — tətbiq kimi açılacaq.</p>';
  const bind = (id, key, conv) => { $(id).addEventListener('change', e => { S[key] = conv(e.target); saveS(); toast('Yadda saxlanıldı'); }); };
  bind('#s_region', 'region', t => t.value);
  bind('#s_quality', 'quality', t => t.value);
  bind('#s_sb', 'sb', t => t.checked);
  bind('#s_audio', 'audio', t => t.checked);
  bind('#s_autoplay', 'autoplay', t => t.checked);
  bind('#s_custom', 'custom', t => t.value.trim());
  $('#s_reset').onclick = () => { LS.set('good', null); LS.set('discoveredAt', 0); discover(); $('#s_srv').textContent = 'hələ seçilməyib'; toast('Növbəti açılışda yenidən seçiləcək'); };
}

// ---------- Pleyer ----------
let cur = null, segs = [], sources = [], srcIdx = 0, saveT = 0, hlsLib = null;

function stopPlayer() {
  const m = media();
  if (m && cur) savePos(m);
  if (hlsLib && hlsLib.inst) { try { hlsLib.inst.destroy(); } catch (e) {} hlsLib.inst = null; }
  if (m) { try { m.pause(); m.removeAttribute('src'); m.load(); } catch (e) {} }
  $('#stage').innerHTML = '';
  cur = null; segs = [];
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
}
const media = () => $('#stage video, #stage audio');

function savePos(m) {
  if (!cur || !m || !(m.currentTime > 0)) return;
  const pos = LS.get('pos', {});
  const near = m.duration && m.currentTime > m.duration - 20;
  if (near) delete pos[cur.id]; else pos[cur.id] = Math.floor(m.currentTime);
  const keys = Object.keys(pos); if (keys.length > 300) delete pos[keys[0]];
  LS.set('pos', pos);
}

function pushList(key, v, max) {
  const a = LS.get(key, []).filter(x => x.id !== v.id);
  a.unshift(slim(v)); LS.set(key, a.slice(0, max));
}

const canHls = () => !!document.createElement('video').canPlayType('application/vnd.apple.mpegurl');

function buildSources(v) {
  const out = [];
  if (S.audio && v.audio && !v.live) out.push({ type: 'audio', url: v.audio, label: 'Səs' });
  const pref = S.quality === 'auto' ? 9999 : +S.quality;
  const mux = v.muxed.slice().sort((a, b) => b.q - a.q);
  const fit = mux.filter(m => m.q <= pref);
  const muxOrd = fit.concat(mux.filter(m => fit.indexOf(m) < 0));
  // iPhone-da HLS keyfiyyəti özü seçir və səs+şəkil birlikdədir
  if (v.hls && (v.live || (S.quality === 'auto' && canHls()))) out.push({ type: 'hls', url: v.hls, label: 'Auto' });
  muxOrd.forEach(m => out.push({ type: 'mp4', url: m.url, label: m.label || (m.q + 'p') }));
  if (v.hls && !out.some(s => s.type === 'hls')) out.push({ type: 'hls', url: v.hls, label: 'HLS' });
  if (!S.audio && v.audio && !v.live) out.push({ type: 'audio', url: v.audio, label: 'Səs' });
  out.push({ type: 'embed', label: 'Ehtiyat' });
  return out;
}

function loadHlsJs() {
  if (window.Hls) return Promise.resolve(window.Hls);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = '../app/vendor/hls.min.js';
    s.onload = () => res(window.Hls); s.onerror = rej;
    document.head.appendChild(s);
  });
}

function playSource(i, keepTime) {
  if (!cur) return;
  srcIdx = i;
  const src = sources[i];
  if (!src) return;
  const prev = media();
  const t = keepTime != null ? keepTime : (prev ? prev.currentTime : 0);
  const wasPaused = prev ? prev.paused && prev.currentTime > 0 : false;
  if (hlsLib && hlsLib.inst) { try { hlsLib.inst.destroy(); } catch (e) {} hlsLib.inst = null; }
  const st = $('#stage');
  if (src.type === 'embed') {
    st.innerHTML = '<iframe allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/' +
      esc(cur.id) + '?autoplay=1&playsinline=1&rel=0&start=' + Math.floor(t || 0) + '"></iframe>';
    renderSrcChips();
    return;
  }
  if (src.type === 'audio') {
    st.innerHTML = '<div class="aud"><img src="' + big(esc(cur.id)) + '" alt="" referrerpolicy="no-referrer"><audio controls autoplay preload="auto"></audio></div>';
  } else {
    st.innerHTML = '<video controls autoplay playsinline webkit-playsinline preload="auto" poster="' + big(esc(cur.id)) + '"></video>';
  }
  const m = media();
  m.playbackRate = S.speed || 1;
  m.defaultPlaybackRate = S.speed || 1;
  const start = () => { if (t > 1) { try { m.currentTime = t; } catch (e) {} } };
  m.addEventListener('loadedmetadata', start, { once: true });
  m.addEventListener('error', () => {
    if (m !== media()) return;
    if (srcIdx + 1 < sources.length) { toast('Mənbə işləmədi, növbəti sınanır…'); playSource(srcIdx + 1, m.currentTime || t); }
  });
  m.addEventListener('timeupdate', onTime);
  m.addEventListener('ratechange', () => { if (m.playbackRate !== S.speed) { S.speed = m.playbackRate; saveS(); } });
  m.addEventListener('pause', () => savePos(m));
  m.addEventListener('ended', onEnded);
  if (src.type === 'hls' && !canHls()) {
    loadHlsJs().then(H => {
      if (m !== media()) return;
      if (!H || !H.isSupported()) throw new Error('hls');
      const h = new H(); hlsLib = { inst: h };
      h.on(H.Events.ERROR, (ev, d) => { if (d.fatal && m === media() && srcIdx + 1 < sources.length) playSource(srcIdx + 1, m.currentTime || t); });
      h.loadSource(src.url); h.attachMedia(m);
    }).catch(() => { if (m === media()) playSource(srcIdx + 1, t); });
  } else {
    m.src = src.url;
  }
  const p = m.play();
  if (p && p.catch) p.catch(() => {});
  if (wasPaused) m.pause();
  renderSrcChips();
  mediaSession();
}

function onTime() {
  const m = media(); if (!m || !cur) return;
  if (S.sb && segs.length) {
    const t = m.currentTime;
    for (const [a, b] of segs) {
      if (t >= a && t < b - 0.4) { m.currentTime = b; toast('Sponsor hissəsi ötürüldü'); break; }
    }
  }
  if (Date.now() - saveT > 5000) { saveT = Date.now(); savePos(m); }
}

function onEnded() {
  const m = media();
  if (cur) { const pos = LS.get('pos', {}); delete pos[cur.id]; LS.set('pos', pos); }
  if (S.autoplay && cur && cur.related && cur.related.length) {
    const hist = LS.get('history', []).slice(0, 30).map(x => x.id);
    const next = cur.related.find(r => hist.indexOf(r.id) < 0) || cur.related[0];
    if (m) m.removeEventListener('ended', onEnded);
    location.hash = 'v=' + next.id;
  }
}

function mediaSession() {
  if (!('mediaSession' in navigator) || !cur) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: cur.title, artist: cur.author || '', album: 'Huso Video',
      artwork: [{ src: big(cur.id), sizes: '480x360', type: 'image/jpeg' }],
    });
    const m = () => media();
    navigator.mediaSession.setActionHandler('play', () => m() && m().play());
    navigator.mediaSession.setActionHandler('pause', () => m() && m().pause());
    navigator.mediaSession.setActionHandler('seekbackward', () => { if (m()) m().currentTime -= 10; });
    navigator.mediaSession.setActionHandler('seekforward', () => { if (m()) m().currentTime += 10; });
    navigator.mediaSession.setActionHandler('nexttrack', () => { if (cur && cur.related[0]) location.hash = 'v=' + cur.related[0].id; });
  } catch (e) {}
}

function renderSrcChips() {
  const box = $('#srcs'); if (!box) return;
  box.innerHTML = sources.map((s, i) => '<button class="chip' + (i === srcIdx ? ' on' : '') + '" data-i="' + i + '">' + esc(s.label) + '</button>').join('');
}

function loadSegments(id) {
  segs = [];
  if (!S.sb) return;
  const cats = encodeURIComponent(JSON.stringify(['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'music_offtopic']));
  getJSON('https://sponsor.ajay.app/api/skipSegments?videoID=' + encodeURIComponent(id) + '&categories=' + cats, 8000)
    .then(d => { if (cur && cur.id === id && Array.isArray(d)) segs = d.map(s => s.segment).filter(Array.isArray); })
    .catch(() => {});
}

async function watch(id) {
  resetMain('');
  $('#list').classList.add('hidden');
  const w = $('#watch'); w.classList.remove('hidden');
  $('#stage').innerHTML = '<img src="' + big(esc(id)) + '" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;opacity:.4"><div class="spin" style="position:absolute;inset:0;margin:auto"></div>';
  $('#vinfo').innerHTML = '';
  const token = viewToken;
  let v;
  try { v = await call('video', id); } catch (e) {
    v = { id, title: '', author: '', muxed: [], hls: null, audio: null, related: [], desc: '' };
    toast('Serverlər cavab vermədi — ehtiyat pleyer');
  }
  if (token !== viewToken) return;
  cur = v;
  document.title = (v.title || 'Video') + ' — Huso Video';
  sources = buildSources(v);
  const resume = (LS.get('pos', {})[id]) || 0;
  if (v.title) pushList('history', v, 200);
  loadSegments(id);
  const saved = LS.get('saved', []).some(x => x.id === id);
  const meta = [v.views >= 0 ? fmtViews(v.views) + ' baxış' : '', esc(v.when || ''), v.likes > 0 ? '👍 ' + fmtViews(v.likes) : ''].filter(Boolean).join(' · ');
  $('#vinfo').innerHTML =
    '<h1>' + esc(v.title || 'Video') + '</h1>' +
    '<div class="cm">' + meta + '</div>' +
    '<div class="row">' + (v.author ? '<button class="author" id="au">' + esc(v.author) + '</button>' : '') + '</div>' +
    '<div class="row">' +
      '<button class="chip' + (saved ? ' on' : '') + '" id="sv">' + (saved ? '★ Saxlanılıb' : '☆ Saxla') + '</button>' +
      '<select class="chip" id="sp" aria-label="Sürət">' + [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(r => '<option value="' + r + '"' + (r === (S.speed || 1) ? ' selected' : '') + '>' + r + '×</option>').join('') + '</select>' +
      '<button class="chip" id="sh">Linki kopyala</button>' +
    '</div>' +
    '<div class="row" id="srcs"></div>' +
    (v.desc ? '<div class="desc" id="desc">' + esc(v.desc) + '</div>' : '') +
    (v.related.length ? '<h2>Növbəti</h2><div class="grid">' + v.related.map(card).join('') + '</div>' : '');
  playSource(0, resume);
  if (resume > 5) toast(fmtDur(resume) + ' saniyədən davam edir');
  $('#srcs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) playSource(+b.dataset.i); });
  $('#sv').onclick = () => {
    const list = LS.get('saved', []);
    const has = list.some(x => x.id === id);
    if (has) LS.set('saved', list.filter(x => x.id !== id)); else pushList('saved', v.title ? v : { id, title: 'Video' }, 500);
    $('#sv').classList.toggle('on', !has); $('#sv').textContent = has ? '☆ Saxla' : '★ Saxlanılıb';
  };
  $('#sp').onchange = e => { S.speed = +e.target.value; saveS(); const m = media(); if (m) m.playbackRate = S.speed; };
  $('#sh').onclick = () => {
    const link = 'https://youtu.be/' + id;
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast('Link kopyalandı'), () => toast(link));
  };
  const au = $('#au'); if (au) au.onclick = () => { location.hash = 'q=' + encodeURIComponent(v.author); };
  const d = $('#desc'); if (d) d.onclick = () => d.classList.toggle('open');
}

// ---------- Marşrut ----------
function parseYt(s) {
  const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(s);
  return m ? m[1] : null;
}

function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('v=')) return watch(h.slice(2, 13));
  if (h.startsWith('q=')) return search(h.slice(2));
  if (h === 'saved') return localList('saved', 'Saxlanılanlar', 'saved');
  if (h === 'history') return localList('history', 'Tarixçə', 'history');
  if (h === 'settings') return settings();
  return home();
}

$('#sform').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('#q').value.trim(); if (!q) return;
  $('#q').blur();
  const id = parseYt(q);
  location.hash = id ? 'v=' + id : 'q=' + encodeURIComponent(q);
});
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const tab = b.dataset.tab;
  const target = tab === 'home' ? '' : tab;
  if (location.hash.slice(1) === target) route();
  else location.hash = target;
});
window.addEventListener('hashchange', route);
window.addEventListener('pagehide', () => { const m = media(); if (m) savePos(m); });

// Paylaşılan link ilə açılış: ?v=ID və ya ?url=...
(() => {
  const p = new URLSearchParams(location.search);
  const id = p.get('v') || parseYt(p.get('url') || p.get('text') || '');
  if (id && /^[\w-]{11}$/.test(id)) { history.replaceState(null, '', location.pathname + '#v=' + id); }
})();

discover();
route();
})();
