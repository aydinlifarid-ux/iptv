// ==UserScript==
// @name         YouTube AdFree (iOS Safari)
// @namespace    aydinlifarid-ux
// @version      1.0.0
// @description  YouTube Safari-də reklamsız: video reklamlarını silir/ötürür, lent reklamlarını gizlədir, SponsorBlock, ekran bağlı olanda oxutma.
// @match        *://*.youtube.com/*
// @match        *://youtube.com/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  // ---- Ayarlar ----
  const CFG = {
    sponsorBlock: true,      // sponsor, intro, "abunə olun" hissələrini ötür
    sbCategories: ['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'music_offtopic'],
    backgroundPlay: true,    // başqa tətbiqə keçəndə / ekran bağlananda dayanmasın
    hideShorts: false,       // Shorts rəflərini gizlət
  };

  // ---- 1. Player cavabından reklamları silmək ----
  const AD_KEYS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'];
  function strip(o) {
    if (!o || typeof o !== 'object') return o;
    for (const k of AD_KEYS) if (k in o) delete o[k];
    if (o.playerResponse) strip(o.playerResponse);
    if (Array.isArray(o)) o.forEach(x => x && x.playerResponse && strip(x.playerResponse));
    return o;
  }

  const origParse = JSON.parse;
  JSON.parse = function () { return strip(origParse.apply(this, arguments)); };

  const origJson = Response.prototype.json;
  Response.prototype.json = function () { return origJson.apply(this, arguments).then(strip); };

  let initialPR;
  try {
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      get: () => initialPR,
      set: v => { initialPR = strip(v); },
    });
  } catch (e) { /* artıq təyin olunub */ }

  // ---- 2. Fon rejimində oxutma ----
  if (CFG.backgroundPlay) {
    const def = (k, v) => { try { Object.defineProperty(document, k, { configurable: true, get: () => v }); } catch (e) {} };
    def('hidden', false);
    def('webkitHidden', false);
    def('visibilityState', 'visible');
    def('webkitVisibilityState', 'visible');
    const block = e => e.stopImmediatePropagation();
    for (const t of ['visibilitychange', 'webkitvisibilitychange']) window.addEventListener(t, block, true);
  }

  // ---- 3. Reklam elementlərini gizlətmək (CSS) ----
  const hide = [
    // mobil sayt (m.youtube.com)
    'ytm-promoted-sparkles-web-renderer', 'ytm-promoted-video-renderer', 'ytm-companion-ad-renderer',
    'ytm-ad-slot-renderer', 'ad-slot-renderer', 'ytm-statement-banner-renderer', 'ytm-mealbar-promo-renderer',
    'ytm-rich-item-renderer:has(ad-slot-renderer)', 'ytm-item-section-renderer:has(ad-slot-renderer)',
    'ytm-paid-content-overlay-renderer', 'ytm-engagement-panel-section-list-renderer[target-id*="ads"]',
    // masaüstü sayt (www.youtube.com)
    'ytd-ad-slot-renderer', 'ytd-in-feed-ad-layout-renderer', 'ytd-banner-promo-renderer', 'ytd-promoted-sparkles-web-renderer',
    'ytd-rich-item-renderer:has(ytd-ad-slot-renderer)', 'ytd-statement-banner-renderer', 'ytd-player-legacy-desktop-watch-ads-renderer',
    '#masthead-ad', '#player-ads', '#panels > ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
    // player daxili
    '.ytp-ad-module', '.ytp-ad-overlay-container', '.ytp-ad-text-overlay', '.ytp-ad-player-overlay', '.video-ads',
    // "reklam bloklayıcı" xəbərdarlığı
    'ytd-enforcement-message-view-model', 'tp-yt-paper-dialog:has(ytd-enforcement-message-view-model)',
  ];
  if (CFG.hideShorts) hide.push(
    'ytm-reel-shelf-renderer', 'ytd-reel-shelf-renderer', 'ytm-shorts-lockup-view-model',
    'ytd-rich-shelf-renderer[is-shorts]', 'ytm-pivot-bar-item-renderer:has(.pivot-shorts)');

  function addStyle() {
    const s = document.createElement('style');
    s.id = 'yt-adfree-css';
    s.textContent = hide.map(h => h + '{display:none!important}').join('\n');
    (document.head || document.documentElement).appendChild(s);
  }
  if (document.documentElement) addStyle();
  else document.addEventListener('DOMContentLoaded', addStyle);

  // ---- 4. Yenə də reklam gəlsə — ötür ----
  let mutedByUs = false;
  function handleAds(v) {
    const player = document.querySelector('.html5-video-player');
    const ad = !!(player && player.classList.contains('ad-showing'));
    if (ad && v) {
      if (!v.muted) { v.muted = true; mutedByUs = true; }
      try { v.playbackRate = 16; } catch (e) {}
      if (isFinite(v.duration) && v.duration > 0) v.currentTime = Math.max(0, v.duration - 0.1);
    } else if (!ad && v && mutedByUs) {
      v.muted = false; mutedByUs = false;
      try { v.playbackRate = 1; } catch (e) {}
    }
    document.querySelectorAll('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-overlay-close-button')
      .forEach(b => b.click());
    // xəbərdarlıq pəncərəsi videonu dayandırıbsa
    const warn = document.querySelector('ytd-enforcement-message-view-model');
    if (warn) {
      const dlg = warn.closest('tp-yt-paper-dialog') || warn;
      dlg.remove();
      document.querySelectorAll('tp-yt-iron-overlay-backdrop').forEach(b => b.remove());
      if (v && v.paused) v.play().catch(() => {});
    }
    return ad;
  }

  // ---- 5. SponsorBlock ----
  let sbVid = null, segs = [];
  function videoId() {
    const u = new URL(location.href);
    if (u.pathname.startsWith('/shorts/')) return u.pathname.split('/')[2] || null;
    return u.searchParams.get('v');
  }
  function loadSegs(id) {
    sbVid = id; segs = [];
    if (!id) return;
    const url = 'https://sponsor.ajay.app/api/skipSegments?videoID=' + encodeURIComponent(id) +
      '&categories=' + encodeURIComponent(JSON.stringify(CFG.sbCategories));
    fetch(url).then(r => (r.ok ? origJson.call(r) : [])).then(d => {
      if (sbVid === id && Array.isArray(d)) segs = d.map(s => s.segment).filter(Array.isArray);
    }).catch(() => {});
  }

  let toastEl = null, toastTimer = 0;
  function toast(msg) {
    if (!document.body) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:80px;transform:translateX(-50%);z-index:99999;' +
        'background:rgba(0,0,0,.8);color:#fff;font:14px -apple-system,sans-serif;padding:8px 14px;border-radius:16px;pointer-events:none;transition:opacity .3s';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 1800);
  }

  function handleSponsor(v) {
    if (!CFG.sponsorBlock || !v || !segs.length) return;
    const t = v.currentTime;
    for (const [a, b] of segs) {
      if (t >= a && t < b - 0.3) { v.currentTime = b; toast('SponsorBlock: hissə ötürüldü'); break; }
    }
  }

  // ---- Əsas dövr ----
  setInterval(() => {
    const v = document.querySelector('.html5-video-player video, video');
    const ad = handleAds(v);
    if (CFG.sponsorBlock) {
      const id = videoId();
      if (id !== sbVid) loadSegs(id);
      if (!ad) handleSponsor(v);
    }
  }, 300);
})();
