"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s != null ? s : "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem("huso." + k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    localStorage.setItem("huso." + k, JSON.stringify(v));
  }
};
const uid = () => Math.random().toString(36).slice(2, 10);
const fmtTime = (ms) => new Date(ms).toLocaleTimeString("az", { hour: "2-digit", minute: "2-digit" });
const S = {
  playlists: store.get("playlists", []),
  activeId: store.get("activeId", null),
  favs: store.get("favs", {}),
  // plId -> [url]
  recent: store.get("recent", {}),
  // plId -> [channel]
  settings: Object.assign({ extPlayer: "", xtFormat: "m3u8", autoFs: false, maxQuality: true, volume: 1, lastUrl: null }, store.get("settings", {})),
  view: "live",
  channels: [],
  groups: [],
  group: "__all",
  vodCats: [],
  vodItems: [],
  seriesCats: [],
  seriesItems: [],
  shown: [],
  // channels currently in the list (zap context)
  current: null,
  // channel playing
  epg: { progs: {}, names: {} },
  loadingPl: null
};
if (!S.playlists.length && !store.get("seeded", false)) {
  S.playlists.push({ id: "default", type: "m3u_url", name: "AZ · RU · TR", url: "https://raw.githubusercontent.com/aydinlifarid-ux/iptv/main/azrutr.m3u" });
  S.activeId = "default";
  store.set("playlists", S.playlists);
  store.set("activeId", S.activeId);
  store.set("seeded", true);
}
const saveSettings = () => store.set("settings", S.settings);
const activePl = () => S.playlists.find((p) => p.id === S.activeId) || null;
function toast(msg, ms = 2600) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add("hidden"), ms);
}
function parseM3U(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const out = [];
  let epgUrl = "";
  let cur = null, grp = "";
  const attr = (s, k) => {
    const m = new RegExp(k + '="([^"]*)"', "i").exec(s);
    return m ? m[1] : "";
  };
  for (let raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith("#EXTM3U")) {
      epgUrl = attr(l, "url-tvg") || attr(l, "x-tvg-url") || "";
      continue;
    }
    if (l.startsWith("#EXTINF")) {
      const comma = findTitleComma(l);
      const head = l.slice(0, comma), name = l.slice(comma + 1).trim();
      cur = {
        name: name || attr(head, "tvg-name") || "Kanal",
        tvgId: attr(head, "tvg-id"),
        logo: attr(head, "tvg-logo"),
        group: attr(head, "group-title"),
        catchup: attr(head, "catchup")
      };
      continue;
    }
    if (l.startsWith("#EXTGRP:")) {
      grp = l.slice(8).trim();
      continue;
    }
    if (l.startsWith("#")) continue;
    if (!cur) cur = { name: l.split("/").pop(), tvgId: "", logo: "", group: "" };
    cur.url = l;
    cur.group = cur.group || grp || t("Digər");
    out.push(cur);
    cur = null;
    grp = "";
  }
  out.forEach((c, i) => c.num = i + 1);
  return { channels: out, epgUrl: epgUrl.split(",")[0].trim() };
}
function findTitleComma(l) {
  let q = false;
  for (let i = 0; i < l.length; i++) {
    if (l[i] === '"') q = !q;
    else if (l[i] === "," && !q) return i;
  }
  return l.length;
}
function xtBase(pl) {
  return pl.server.replace(/\/+$/, "");
}
function xtApi(pl, action, extra = "") {
  return "".concat(xtBase(pl), "/player_api.php?username=").concat(encodeURIComponent(pl.user), "&password=").concat(encodeURIComponent(pl.pass)).concat(action ? "&action=" + action : "").concat(extra);
}
function loadXtreamLive(pl) {
  return __async(this, null, function* () {
    const auth = yield window.api.fetchJson(xtApi(pl, ""));
    if (auth && auth.user_info && auth.user_info.auth === 0) throw new Error(t("İstifadəçi adı və ya şifrə yanlışdır"));
    const [cats, streams] = yield Promise.all([window.api.fetchJson(xtApi(pl, "get_live_categories")), window.api.fetchJson(xtApi(pl, "get_live_streams"))]);
    const catName = {};
    (cats || []).forEach((c) => catName[c.category_id] = c.category_name);
    const fmt = S.settings.xtFormat;
    const chans = (streams || []).map((s, i) => ({
      name: s.name,
      logo: s.stream_icon || "",
      tvgId: s.epg_channel_id || "",
      group: catName[s.category_id] || t("Digər"),
      url: "".concat(xtBase(pl), "/live/").concat(encodeURIComponent(pl.user), "/").concat(encodeURIComponent(pl.pass), "/").concat(s.stream_id, ".").concat(fmt),
      num: s.num || i + 1,
      streamId: s.stream_id,
      catchup: s.tv_archive ? "xc" : "",
      archiveDays: s.tv_archive_duration
    }));
    const order = (cats || []).map((c) => c.category_name);
    return { channels: chans, order, epgUrl: "".concat(xtBase(pl), "/xmltv.php?username=").concat(encodeURIComponent(pl.user), "&password=").concat(encodeURIComponent(pl.pass)), auth };
  });
}
function buildGroups(chans, order) {
  const count = /* @__PURE__ */ new Map();
  chans.forEach((c) => count.set(c.group, (count.get(c.group) || 0) + 1));
  let names = [...count.keys()];
  if (order && order.length) names.sort((a, b) => (order.indexOf(a) + 1 || 1e9) - (order.indexOf(b) + 1 || 1e9));
  return names.map((n) => ({ name: n, n: count.get(n) }));
}
function loadPlaylist(pl) {
  return __async(this, null, function* () {
    S.channels = [];
    S.groups = [];
    S.group = "__all";
    S.epg = { progs: {}, names: {} };
    S.vodCats = [];
    S.vodItems = [];
    S.seriesCats = [];
    S.seriesItems = [];
    document.querySelectorAll(".nav.xt").forEach((b) => b.classList.toggle("hidden", !pl || pl.type !== "xtream"));
    if (!pl) {
      render();
      return;
    }
    S.loadingPl = pl.id;
    renderList();
    $("#groups").innerHTML = '<div class="empty">'.concat(t("Yüklənir…"), "</div>");
    try {
      let res;
      if (pl.type === "xtream") res = yield loadXtreamLive(pl);
      else {
        const text = pl.type === "m3u_file" ? yield window.api.readFile(pl.path) : yield window.api.fetchText(pl.url);
        res = parseM3U(text);
      }
      if (S.loadingPl !== pl.id) return;
      if (PF.ios && location.protocol === "https:") res.channels = res.channels.filter((c) => !/^http:/i.test(c.url));
      S.channels = res.channels;
      S.groups = buildGroups(res.channels, res.order);
      S.loadingPl = null;
      render();
      toast(t("{0}: {1} kanal", pl.name, S.channels.length));
      const epgUrl = pl.epgUrl || res.epgUrl;
      if (epgUrl) loadEpg(epgUrl, pl.id);
    } catch (e) {
      S.loadingPl = null;
      $("#groups").innerHTML = "";
      $("#list .vspace").innerHTML = '<div class="empty">'.concat(t("Pleylist yüklənmədi:"), "<br>").concat(esc(e.message || e), "</div>");
      $("#list .vspace").style.height = "auto";
    }
  });
}
function loadEpg(url, plId) {
  return __async(this, null, function* () {
    try {
      const epg = yield window.api.loadEpg(url);
      if (S.activeId !== plId) return;
      S.epg = epg;
      renderList();
      renderInfo();
      toast(t("EPG yükləndi ({0} kanal)", Object.keys(epg.progs).length));
    } catch (e) {
      toast(t("EPG yüklənmədi: ") + (e.message || e));
    }
  });
}
function progsFor(ch) {
  if (!ch) return null;
  const p = S.epg.progs;
  return p[ch.tvgId] || p[S.epg.names[(ch.name || "").toLowerCase()]] || null;
}
function nowProg(ch) {
  const list = progsFor(ch);
  if (!list) return null;
  const now = Date.now();
  return list.find((x) => x[0] <= now && x[1] > now) || null;
}
function setView(v) {
  S.view = v;
  document.querySelectorAll(".nav").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  const isPage = v === "playlists" || v === "settings";
  $("#browser").classList.toggle("hidden", isPage);
  $("#stage").classList.toggle("hidden", isPage);
  $("#page").classList.toggle("hidden", !isPage);
  if (v === "playlists") return renderPlaylistsPage();
  if (v === "settings") return renderSettingsPage();
  $("#search").value = "";
  if (v === "movies" && !S.vodCats.length) loadVod();
  if (v === "series" && !S.seriesCats.length) loadSeries();
  S.group = "__all";
  render();
}
function render() {
  renderPlSelect();
  const xt = !!(activePl() && activePl().type === "xtream");
  document.querySelectorAll(".nav.xt").forEach((n) => n.classList.toggle("hidden", !xt));
  const grid = S.view === "movies" || S.view === "series";
  document.body.classList.toggle("wideGrid", grid);
  $("#list").classList.toggle("hidden", grid);
  $("#grid").classList.toggle("hidden", !grid);
  $("#groupsCol").classList.toggle("hidden", S.view === "fav" || S.view === "recent");
  renderGroups();
  if (grid) renderGrid();
  else renderList();
}
function renderPlSelect() {
  const sel = $("#plSelect");
  sel.innerHTML = S.playlists.length ? S.playlists.map((p) => '<option value="'.concat(p.id, '" ').concat(p.id === S.activeId ? "selected" : "", ">").concat(esc(p.name), "</option>")).join("") : "<option>".concat(t("Pleylist yoxdur"), "</option>");
}
function renderGroups() {
  const box = $("#groups");
  let groups, total;
  if (S.view === "movies") {
    groups = S.vodCats;
    total = S.vodItems.length;
    $("#groupsHead").textContent = t("Kateqoriyalar");
  } else if (S.view === "series") {
    groups = S.seriesCats;
    total = S.seriesItems.length;
    $("#groupsHead").textContent = t("Kateqoriyalar");
  } else {
    groups = S.groups;
    total = S.channels.length;
    $("#groupsHead").textContent = t("Qruplar");
  }
  if (S.loadingPl) return;
  if (!groups.length) {
    box.innerHTML = activePl() ? "" : '<div class="empty">'.concat(t("Əvvəlcə pleylist əlavə edin"), "</div>");
    return;
  }
  box.innerHTML = ['<div class="grp '.concat(S.group === "__all" ? "active" : "", '" data-g="__all"><span>').concat(t("Hamısı"), '</span><span class="n">').concat(total, "</span></div>")].concat(groups.map((g) => '<div class="grp '.concat(S.group === g.name ? "active" : "", '" data-g="').concat(esc(g.name), '"><span>').concat(esc(g.name), '</span><span class="n">').concat(g.n, "</span></div>"))).join("");
}
function filteredChannels() {
  const q = $("#search").value.trim().toLowerCase();
  const pl = activePl();
  let list;
  if (S.view === "fav") {
    const f = new Set(pl && S.favs[pl.id] || []);
    list = S.channels.filter((c) => f.has(c.url));
  } else if (S.view === "recent") list = pl && S.recent[pl.id] || [];
  else list = S.group === "__all" ? S.channels : S.channels.filter((c) => c.group === S.group);
  if (q) list = list.filter((c) => c.name.toLowerCase().includes(q));
  return list;
}
const PF = window.PLATFORM || {};
const ROW = PF.tv ? 66 : PF.mobile ? 58 : 46;
document.documentElement.style.setProperty("--row", ROW + "px");
function renderList() {
  const box = $("#list"), space = box.querySelector(".vspace");
  if (S.loadingPl) {
    space.style.height = "auto";
    space.innerHTML = '<div class="empty"><div id="spinner" style="position:static;margin:20px auto"></div>'.concat(t("Pleylist yüklənir…"), "</div>");
    return;
  }
  S.shown = filteredChannels();
  if (!S.shown.length) {
    space.style.height = "auto";
    const msg = t(!activePl() ? "Pleylist yoxdur. «Pleylistlər» bölməsindən əlavə edin." : S.view === "fav" ? "Sevimli kanal yoxdur. Kanalı açıb ☆ düyməsini basın." : S.view === "recent" ? "Hələ heç nəyə baxılmayıb." : "Heç nə tapılmadı.");
    space.innerHTML = '<div class="empty">'.concat(msg, "</div>");
    return;
  }
  space.style.height = S.shown.length * ROW + "px";
  paintRows();
}
function paintRows() {
  const box = $("#list"), space = box.querySelector(".vspace");
  if (!S.shown.length) return;
  const first = Math.max(0, Math.floor(box.scrollTop / ROW) - 8);
  const last = Math.min(S.shown.length, Math.ceil((box.scrollTop + box.clientHeight) / ROW) + 8);
  const pl = activePl();
  const fav = new Set(pl && S.favs[pl.id] || []);
  let html = "";
  for (let i = first; i < last; i++) {
    const c = S.shown[i], np = nowProg(c);
    const logo = c.logo ? '<img src="'.concat(esc(c.logo), "\" loading=\"lazy\" onerror=\"this.replaceWith(Object.assign(document.createElement('div'),{className:'logoPh',textContent:'TV'}))\">") : '<div class="logoPh">TV</div>';
    html += '<div class="ch '.concat(S.current && S.current.url === c.url ? "active" : "", '" data-i="').concat(i, '" style="top:').concat(i * ROW, 'px">\n      <span class="num">').concat(c.num || i + 1, "</span>").concat(logo, '\n      <div class="t"><div class="nm">').concat(esc(c.name), "</div>").concat(np ? '<div class="now">'.concat(esc(np[2]), "</div>") : "", "</div>\n      ").concat(fav.has(c.url) ? '<span class="star">★</span>' : "", "</div>");
  }
  space.innerHTML = html;
}
function loadVod() {
  return __async(this, null, function* () {
    const pl = activePl();
    if (!pl || pl.type !== "xtream") return;
    $("#grid").innerHTML = '<div class="empty">'.concat(t("Filmlər yüklənir…"), "</div>");
    try {
      const [cats, items] = yield Promise.all([window.api.fetchJson(xtApi(pl, "get_vod_categories")), window.api.fetchJson(xtApi(pl, "get_vod_streams"))]);
      const name = {};
      (cats || []).forEach((c) => name[c.category_id] = c.category_name);
      S.vodItems = (items || []).map((m) => ({
        name: m.name,
        logo: m.stream_icon,
        group: name[m.category_id] || t("Digər"),
        rating: m.rating,
        url: "".concat(xtBase(pl), "/movie/").concat(encodeURIComponent(pl.user), "/").concat(encodeURIComponent(pl.pass), "/").concat(m.stream_id, ".").concat(m.container_extension || "mp4"),
        vod: true,
        id: m.stream_id
      }));
      S.vodCats = buildGroups(S.vodItems, (cats || []).map((c) => c.category_name));
      if (S.view === "movies") render();
    } catch (e) {
      $("#grid").innerHTML = '<div class="empty">'.concat(t("Yüklənmədi: {0}", esc(e.message)), "</div>");
    }
  });
}
function loadSeries() {
  return __async(this, null, function* () {
    const pl = activePl();
    if (!pl || pl.type !== "xtream") return;
    $("#grid").innerHTML = '<div class="empty">'.concat(t("Seriallar yüklənir…"), "</div>");
    try {
      const [cats, items] = yield Promise.all([window.api.fetchJson(xtApi(pl, "get_series_categories")), window.api.fetchJson(xtApi(pl, "get_series"))]);
      const name = {};
      (cats || []).forEach((c) => name[c.category_id] = c.category_name);
      S.seriesItems = (items || []).map((s) => ({ name: s.name, logo: s.cover, group: name[s.category_id] || t("Digər"), plot: s.plot, id: s.series_id, rating: s.rating }));
      S.seriesCats = buildGroups(S.seriesItems, (cats || []).map((c) => c.category_name));
      if (S.view === "series") render();
    } catch (e) {
      $("#grid").innerHTML = '<div class="empty">'.concat(t("Yüklənmədi: {0}", esc(e.message)), "</div>");
    }
  });
}
let gridItems = [];
function renderGrid() {
  const all = S.view === "movies" ? S.vodItems : S.seriesItems;
  if (!all.length) return;
  const q = $("#search").value.trim().toLowerCase();
  gridItems = all.filter((x) => (S.group === "__all" || x.group === S.group) && (!q || x.name.toLowerCase().includes(q)));
  const lim = gridItems.slice(0, 600);
  $("#grid").innerHTML = lim.length ? lim.map((x, i) => '<div class="card" data-i="'.concat(i, '"><img src="').concat(esc(x.logo || ""), '" loading="lazy" onerror="this.style.visibility=\'hidden\'"><div class="ct" title="').concat(esc(x.name), '">').concat(esc(x.name), "</div></div>")).join("") + (gridItems.length > 600 ? '<div class="empty" style="grid-column:1/-1">'.concat(t("+{0} daha — axtarışla daraldın", gridItems.length - 600), "</div>") : "") : '<div class="empty">'.concat(t("Heç nə tapılmadı."), "</div>");
}
function openSeries(s) {
  return __async(this, null, function* () {
    const pl = activePl();
    showModal("<h2>".concat(esc(s.name), '</h2><div class="empty">').concat(t("Yüklənir…"), "</div>"));
    try {
      const info = yield window.api.fetchJson(xtApi(pl, "get_series_info", "&series_id=" + s.id));
      const eps = info.episodes || {};
      const seasons = Object.keys(eps).sort((a, b) => +a - +b);
      const plot = info.info && info.info.plot || s.plot || "";
      let html = "<h2>".concat(esc(s.name), '</h2><p style="color:var(--muted)">').concat(esc(plot), '</p><div class="tabs" id="seasonTabs">').concat(seasons.map((n, i) => '<button class="'.concat(i ? "" : "on", '" data-s="').concat(n, '">').concat(t("Mövsüm {0}", n), "</button>")).join(""), '</div><div id="epList"></div>');
      showModal(html);
      const showSeason = (n) => {
        document.querySelectorAll("#seasonTabs button").forEach((b) => b.classList.toggle("on", b.dataset.s === n));
        $("#epList").innerHTML = (eps[n] || []).map((e, i) => '<div class="ep" data-s="'.concat(n, '" data-i="').concat(i, '"><b>').concat(e.episode_num, ".</b> ").concat(esc(e.title), "</div>")).join("");
      };
      $("#seasonTabs").onclick = (ev) => {
        const b = ev.target.closest("button");
        if (b) showSeason(b.dataset.s);
      };
      $("#epList").onclick = (ev) => {
        const d = ev.target.closest(".ep");
        if (!d) return;
        const e = eps[d.dataset.s][+d.dataset.i];
        hideModal();
        play({
          name: "".concat(s.name, " — S").concat(d.dataset.s, "E").concat(e.episode_num),
          logo: s.logo,
          group: t("Serial"),
          vod: true,
          url: "".concat(xtBase(pl), "/series/").concat(encodeURIComponent(pl.user), "/").concat(encodeURIComponent(pl.pass), "/").concat(e.id, ".").concat(e.container_extension || "mp4")
        }, []);
      };
      if (seasons.length) showSeason(seasons[0]);
    } catch (e) {
      showModal("<h2>".concat(esc(s.name), '</h2><div class="empty">').concat(t("Yüklənmədi: {0}", esc(e.message)), "</div>"));
    }
  });
}
function showModal(html) {
  $("#modalBox").innerHTML = html;
  $("#modal").classList.remove("hidden");
}
function hideModal() {
  $("#modal").classList.add("hidden");
}
const video = $("#video");
let hls = null, mpp = null, chain = [], tryIdx = 0, stallTimer = null, retries = 0, gen = 0, autoOnce = false;
function destroyEngines() {
  if (hls) {
    hls.destroy();
    hls = null;
  }
  if (mpp) {
    try {
      mpp.pause();
      mpp.unload();
      mpp.detachMediaElement();
      mpp.destroy();
    } catch (e) {
    }
    mpp = null;
  }
  video.removeAttribute("src");
  video.load();
}
function engineChain(url) {
  const u = url.toLowerCase().split("?")[0];
  if (/\.m3u8$/.test(u) || u.includes(".m3u8")) return PF.ios ? ["native", "hls"] : ["hls", "native"];
  if (/\.(mp4|mkv|webm|mov|m4v|avi)$/.test(u)) return ["native", "mpegts"];
  if (/\.ts$/.test(u)) return ["mpegts", "hls"];
  return ["mpegts", "hls", "native"];
}
function play(ch, context) {
  if (!ch || !ch.url) return;
  S.current = ch;
  if (context) S.zap = context;
  retries = 0;
  autoOnce = false;
  chain = engineChain(ch.url);
  tryIdx = 0;
  $("#idle").classList.add("hidden");
  document.body.classList.add("playing");
  startEngine();
  addRecent(ch);
  S.settings.lastUrl = ch.url;
  saveSettings();
  renderInfo();
  paintRows();
  showOverlay();
  if (S.settings.autoFs && !document.body.classList.contains("fs") && !ch.vod) setFs(true);
}
function startEngine() {
  const ch = S.current;
  if (!ch) return;
  destroyEngines();
  const my = ++gen;
  const fail = (r) => {
    if (my === gen) nextEngine(r);
  };
  $("#perr").classList.add("hidden");
  $("#spinner").classList.remove("hidden");
  $("#cAudio").classList.add("hidden");
  $("#cQuality").classList.add("hidden");
  const kind = chain[tryIdx];
  try {
    if (kind === "hls" && window.Hls && Hls.isSupported()) {
      const force = S.settings.maxQuality && !autoOnce;
      const h = hls = new Hls({
        maxBufferLength: 30,
        liveSyncDurationCount: 3,
        enableWorker: true,
        manifestLoadingMaxRetry: 1,
        manifestLoadingTimeOut: 1e4,
        levelLoadingMaxRetry: 2,
        fragLoadingMaxRetry: 3,
        capLevelToPlayerSize: false,
        abrEwmaDefaultEstimate: force ? 5e7 : 5e6,
        testBandwidth: !force
      });
      h.on(Hls.Events.ERROR, (_e, d) => {
        if (!d.fatal || my !== gen) return;
        if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !h._recovered) {
          h._recovered = true;
          h.recoverMediaError();
          return;
        }
        if (force) {
          autoOnce = true;
          startEngine();
          return;
        }
        fail(d.details);
      });
      h.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!force || h.levels.length < 2) return;
        let top = 0;
        h.levels.forEach((l, i) => {
          const b = h.levels[top];
          if ((l.height || 0) > (b.height || 0) || (l.height || 0) === (b.height || 0) && (l.bitrate || 0) > (b.bitrate || 0)) top = i;
        });
        h.startLevel = top;
        h.currentLevel = top;
      });
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => fillAudio(hls.audioTracks.map((tr, i) => ({ i, label: tr.name || tr.lang || t("Trek {0}", i + 1) })), hls.audioTrack));
      h.on(Hls.Events.MANIFEST_PARSED, () => fillQuality());
      h.on(Hls.Events.LEVEL_SWITCHED, () => fillQuality());
      hls.loadSource(ch.url);
      hls.attachMedia(video);
    } else if (kind === "mpegts" && window.mpegts && mpegts.isSupported()) {
      mpp = mpegts.createPlayer(
        { type: "mpegts", isLive: !ch.vod, url: ch.url },
        { enableWorker: true, lazyLoad: false, liveBufferLatencyChasing: true, liveBufferLatencyMaxLatency: 8, autoCleanupSourceBuffer: true }
      );
      let failed = false;
      mpp.on(mpegts.Events.ERROR, (t2, d) => {
        if (!failed) {
          failed = true;
          fail("".concat(t2, " ").concat(d));
        }
      });
      mpp.attachMediaElement(video);
      mpp.load();
    } else if (kind === "native") {
      video.src = ch.url;
    } else return fail("unsupported");
    const p = video.play();
    if (p) p.catch(() => {
    });
  } catch (e) {
    fail(e.message);
  }
}
function nextEngine(reason) {
  console.warn("engine failed", chain[tryIdx], reason);
  if (tryIdx < chain.length - 1) {
    tryIdx++;
    startEngine();
    return;
  }
  showError(reason);
}
function showError(reason) {
  gen++;
  destroyEngines();
  $("#spinner").classList.add("hidden");
  $("#perrMsg").innerHTML = "".concat(t("Yayım açılmadı."), '<br><small style="color:var(--muted)">').concat(t(PF.webos ? "Kanal işləmir, ya da kodek (HEVC/AC3) dəstəklənmir." : "Kanal işləmir, ya da kodek (HEVC/AC3) dəstəklənmir. VLC-də açmağa cəhd edin."), "</small>");
  $("#perr").classList.remove("hidden");
}
const qLabel = (h, br) => h ? h + "p" : br ? Math.round(br / 1e3) + " kbps" : "?";
function fillQuality() {
  const sel = $("#cQuality");
  if (hls && hls.levels && hls.levels.length > 1) {
    const cur = hls.levels[hls.currentLevel] || hls.levels[hls.nextLevel];
    const seen = /* @__PURE__ */ new Set();
    const order = hls.levels.map((l, i) => ({ i, h: l.height, br: l.bitrate })).sort((a, b) => b.h - a.h || b.br - a.br).filter((l) => {
      const k = l.h || l.br;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    sel.innerHTML = '<option value="-1" '.concat(hls.autoLevelEnabled ? "selected" : "", ">").concat(hls.autoLevelEnabled && cur ? t("Avto ({0})", qLabel(cur.height, cur.bitrate)) : t("Avto"), "</option>") + order.map((l) => '<option value="'.concat(l.i, '" ').concat(!hls.autoLevelEnabled && hls.currentLevel === l.i ? "selected" : "", ">").concat(qLabel(l.h, l.br), "</option>")).join("");
    sel.disabled = false;
  } else if (video.videoHeight) {
    sel.innerHTML = "<option>".concat(video.videoHeight, "p</option>");
    sel.disabled = true;
  } else {
    sel.classList.add("hidden");
    return;
  }
  sel.classList.remove("hidden");
}
function fillAudio(tracks, cur) {
  const sel = $("#cAudio");
  if (tracks.length < 2) {
    sel.classList.add("hidden");
    return;
  }
  sel.innerHTML = tracks.map((tr) => '<option value="'.concat(tr.i, '" ').concat(tr.i === cur ? "selected" : "", ">").concat(esc(tr.label), "</option>")).join("");
  sel.classList.remove("hidden");
}
video.addEventListener("playing", () => {
  $("#spinner").classList.add("hidden");
  retries = 0;
  clearTimeout(stallTimer);
});
const reportPlaying = () => {
  try {
    if (window.AndroidBridge && AndroidBridge.setPlaying) AndroidBridge.setPlaying(!!S.current && !video.paused);
  } catch (e) {
  }
};
["playing", "pause", "emptied"].forEach((ev) => video.addEventListener(ev, reportPlaying));
video.addEventListener("waiting", () => {
  $("#spinner").classList.remove("hidden");
  clearTimeout(stallTimer);
  stallTimer = setTimeout(() => {
    if (S.current && !S.current.vod && retries < 3) {
      retries++;
      startEngine();
    }
  }, 15e3);
});
video.addEventListener("error", () => {
  if (chain[tryIdx] === "native" && video.getAttribute("src")) nextEngine("native media error");
});
video.addEventListener("ended", () => {
  if (S.current && !S.current.vod && retries < 3) {
    retries++;
    startEngine();
  }
});
video.addEventListener("resize", () => fillQuality());
video.addEventListener("loadedmetadata", () => {
  fillQuality();
  const at = video.audioTracks;
  if (!hls && at && at.length > 1) fillAudio([...at].map((tr, i) => ({ i, label: tr.label || tr.language || t("Trek {0}", i + 1) })), [...at].findIndex((tr) => tr.enabled));
});
function zap(d) {
  const list = S.zap && S.zap.length ? S.zap : S.shown;
  if (!list.length || !S.current) return;
  let i = list.findIndex((c) => c.url === S.current.url);
  i = (i + d + list.length) % list.length;
  play(list[i]);
  const box = $("#list");
  if (list === S.shown) {
    const top = i * ROW;
    if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - ROW) box.scrollTop = top - box.clientHeight / 2;
  }
}
const fmtDur = (x) => {
  x = Math.max(0, Math.round(x));
  const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), sec = x % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
};
function seek(delta) {
  if (!S.current) return;
  const r = video.seekable;
  let lo = 0, hi = video.duration;
  if (r && r.length) {
    lo = r.start(0);
    hi = r.end(r.length - 1);
  }
  if (!isFinite(hi) || hi - lo < 2) return toast(t("Bu kanalda geri çəkmək olmur"), 1500);
  const live = !isFinite(video.duration) || !S.current.vod;
  const to = Math.min(hi - (live ? 1 : 0.5), Math.max(lo, video.currentTime + delta));
  video.currentTime = to;
  toast((delta < 0 ? "⏪ " : "⏩ ") + (live ? hi - to < 3 ? t("Canlı") : "−" + fmtDur(hi - to) : fmtDur(to) + " / " + fmtDur(hi)), 1200);
}
function showOverlay() {
  const ch = S.current;
  if (!ch) return;
  const np = nowProg(ch);
  $("#ovName").textContent = ch.name;
  $("#ovNow").textContent = np ? "".concat(fmtTime(np[0]), "–").concat(fmtTime(np[1]), "  ").concat(np[2]) : ch.group || "";
  $("#ovLogo").src = ch.logo || "";
  $("#ovLogo").style.visibility = ch.logo ? "visible" : "hidden";
  $("#overlay").classList.remove("hidden");
  clearTimeout(showOverlay._t);
  showOverlay._t = setTimeout(() => $("#overlay").classList.add("hidden"), 4e3);
}
function renderInfo() {
  const ch = S.current;
  if (!ch) return;
  $("#infoName").textContent = ch.name;
  $("#infoGroup").textContent = ch.group || "";
  $("#infoLogo").src = ch.logo || "";
  $("#infoLogo").style.visibility = ch.logo ? "visible" : "hidden";
  const pl = activePl();
  const isFav = pl && (S.favs[pl.id] || []).includes(ch.url);
  $("#favBtn").textContent = isFav ? "★" : "☆";
  $("#favBtn").classList.toggle("hidden", !!ch.vod);
  const list = progsFor(ch);
  if (!list) {
    $("#epg").innerHTML = '<div class="empty">'.concat(ch.vod ? "" : t("Bu kanal üçün TV proqramı (EPG) yoxdur."), "</div>");
    return;
  }
  const now = Date.now();
  const idx = Math.max(0, list.findIndex((x) => x[1] > now));
  $("#epg").innerHTML = list.slice(Math.max(0, idx - 1), idx + 30).map((p) => {
    const live = p[0] <= now && p[1] > now;
    const pct = live ? Math.round((now - p[0]) / (p[1] - p[0]) * 100) : 0;
    return '<div class="prog '.concat(live ? "now" : "", '"><div class="tm">').concat(fmtTime(p[0]), " – ").concat(fmtTime(p[1]), '</div><div><div class="pt">').concat(esc(p[2]), "</div>").concat(p[3] && live ? '<div class="pd">'.concat(esc(p[3]), "</div>") : "").concat(live ? '<div class="bar"><i style="width:'.concat(pct, '%"></i></div>') : "", "</div></div>");
  }).join("");
}
function addRecent(ch) {
  const pl = activePl();
  if (!pl) return;
  const r = (S.recent[pl.id] || []).filter((c) => c.url !== ch.url);
  r.unshift({ name: ch.name, url: ch.url, logo: ch.logo, group: ch.group, tvgId: ch.tvgId, num: ch.num, vod: ch.vod });
  S.recent[pl.id] = r.slice(0, 50);
  store.set("recent", S.recent);
}
function toggleFav() {
  const pl = activePl(), ch = S.current;
  if (!pl || !ch) return;
  const f = S.favs[pl.id] || [];
  const i = f.indexOf(ch.url);
  if (i >= 0) f.splice(i, 1);
  else f.push(ch.url);
  S.favs[pl.id] = f;
  store.set("favs", S.favs);
  renderInfo();
  if (S.view === "fav") renderList();
  else paintRows();
}
function setFs(v) {
  return __async(this, null, function* () {
    const on = yield window.api.toggleFullscreen(v);
    document.body.classList.toggle("fs", on);
    if (on) showOverlay();
    setTimeout(paintRows, 50);
  });
}
window.husoBack = function() {
  if (!$("#modal").classList.contains("hidden")) {
    hideModal();
    return true;
  }
  if (window.TV && window.TV.ctl) {
    window.TV.exitCtl();
    return true;
  }
  if (document.body.classList.contains("fs")) {
    setFs(false);
    return true;
  }
  if (window.TV && window.TV.back()) return true;
  if (S.view !== "live") {
    setView("live");
    return true;
  }
  if (PF.mobile && S.current) {
    stopPlayback();
    return true;
  }
  return false;
};
function stopPlayback() {
  gen++;
  destroyEngines();
  S.current = null;
  $("#idle").classList.remove("hidden");
  $("#perr").classList.add("hidden");
  $("#spinner").classList.add("hidden");
  document.body.classList.remove("playing");
  paintRows();
}
function renderPlaylistsPage() {
  const p = $("#page");
  p.innerHTML = '<div class="page"><h1>'.concat(t("Pleylistlər"), "</h1>\n    ").concat(S.playlists.map((pl) => '<div class="card2" data-id="'.concat(pl.id, '">\n      <div class="t"><div><b>').concat(esc(pl.name), '</b> <span class="badge ').concat(pl.id === S.activeId ? "on" : "", '">').concat(pl.id === S.activeId ? t("aktiv") : { m3u_url: t("M3U link"), m3u_file: t("M3U fayl"), xtream: "Xtream" }[pl.type], '</span></div>\n      <div class="s">').concat(esc(pl.type === "xtream" ? pl.server + " · " + pl.user : pl.url || pl.path), '</div></div>\n      <button data-act="use">').concat(t("Aç"), '</button><button data-act="edit">').concat(t("Düzəlt"), '</button><button data-act="del">').concat(t("Sil"), "</button></div>")).join("") || '<div class="empty" style="text-align:left;padding:0 0 10px">'.concat(t("Hələ pleylist yoxdur."), "</div>"), '\n    <button class="primary" id="addPl">').concat(t("+ Pleylist əlavə et"), "</button></div>");
  $("#addPl").onclick = () => playlistForm();
  p.querySelectorAll(".card2").forEach((c) => c.onclick = (ev) => {
    const act = ev.target.dataset.act;
    if (!act) return;
    const pl = S.playlists.find((x) => x.id === c.dataset.id);
    if (act === "use") {
      activate(pl.id);
      setView("live");
    }
    if (act === "edit") playlistForm(pl);
    if (act === "del" && confirm(t("«{0}» silinsin?", pl.name))) {
      S.playlists = S.playlists.filter((x) => x.id !== pl.id);
      store.set("playlists", S.playlists);
      if (S.activeId === pl.id) activate(S.playlists[0] ? S.playlists[0].id : null);
      renderPlaylistsPage();
    }
  });
}
function playlistForm(edit) {
  let type = edit ? edit.type : "m3u_url";
  let filePath = edit && edit.path;
  const draw = () => {
    showModal("<h2>".concat(t(edit ? "Pleylisti düzəlt" : "Yeni pleylist"), '</h2><div class="page">\n      <div class="tabs" id="ptabs"><button data-t="m3u_url" class="').concat(type === "m3u_url" ? "on" : "", '">').concat(t("M3U link"), "</button>").concat(PF.webos ? "" : '<button data-t="m3u_file" class="'.concat(type === "m3u_file" ? "on" : "", '">').concat(t("M3U fayl"), "</button>"), '<button data-t="xtream" class="').concat(type === "xtream" ? "on" : "", '">Xtream Codes</button></div>\n      <label>').concat(t("Ad"), '</label><input id="fName" value="').concat(esc(edit ? edit.name : ""), '" placeholder="').concat(t("Məs: Evdəki IPTV"), '">\n      ').concat(type === "m3u_url" ? "<label>".concat(t("M3U linki"), '</label><input id="fUrl" value="').concat(esc(edit && edit.url || ""), '" placeholder="http://…/playlist.m3u">') : "", "\n      ").concat(type === "m3u_file" ? "<label>".concat(t("Fayl"), '</label><button id="fPick">').concat(t("Fayl seç…"), '</button> <span id="fPath" style="color:var(--muted)">').concat(esc(filePath || ""), "</span>") : "", "\n      ").concat(type === "xtream" ? "<label>".concat(t("Server (http://host:port)"), '</label><input id="fServer" value="').concat(esc(edit && edit.server || ""), '" placeholder="http://example.com:8080">\n        <label>').concat(t("İstifadəçi adı"), '</label><input id="fUser" value="').concat(esc(edit && edit.user || ""), '">\n        <label>').concat(t("Şifrə"), '</label><input id="fPass" type="password" value="').concat(esc(edit && edit.pass || ""), '">') : "", "\n      <label>").concat(t("EPG linki (XMLTV, istəyə görə)"), '</label><input id="fEpg" value="').concat(esc(edit && edit.epgUrl || ""), '" placeholder="').concat(t("Boş qalsa, pleylistdəki istifadə olunur"), '">\n      <div style="display:flex;gap:10px;margin-top:20px"><button class="primary" id="fSave">').concat(t("Yadda saxla"), '</button><button id="fCancel">').concat(t("Ləğv et"), "</button></div></div>"));
    $("#ptabs").onclick = (e) => {
      const b = e.target.closest("button");
      if (b) {
        type = b.dataset.t;
        draw();
      }
    };
    $("#fCancel").onclick = hideModal;
    if ($("#fPick")) $("#fPick").onclick = () => __async(null, null, function* () {
      const r = yield window.api.openFile();
      if (r) {
        filePath = r.path;
        $("#fPath").textContent = r.name || r.path;
        if (!$("#fName").value) $("#fName").value = (r.name || r.path).split(/[\\/]/).pop().replace(/\.\w+$/, "");
      }
    });
    $("#fSave").onclick = () => {
      const v = (id) => $(id) ? $(id).value.trim() : "";
      const pl = edit ? __spreadValues({}, edit) : { id: uid() };
      Object.assign(pl, { type, name: v("#fName") || t("Pleylist"), epgUrl: v("#fEpg") });
      if (type === "m3u_url") {
        pl.url = v("#fUrl");
        if (!/^https?:\/\//i.test(pl.url)) return toast(t("Düzgün link daxil edin (http…)"));
      }
      if (type === "m3u_file") {
        pl.path = filePath;
        if (!pl.path) return toast(t("Fayl seçin"));
      }
      if (type === "xtream") {
        pl.server = v("#fServer");
        pl.user = v("#fUser");
        pl.pass = $("#fPass").value;
        if (!/^https?:\/\//i.test(pl.server)) pl.server = "http://" + pl.server;
        if (!pl.user || !pl.pass) return toast(t("İstifadəçi adı və şifrəni yazın"));
      }
      if (edit) S.playlists = S.playlists.map((x) => x.id === pl.id ? pl : x);
      else S.playlists.push(pl);
      store.set("playlists", S.playlists);
      hideModal();
      activate(pl.id);
      setView("live");
    };
  };
  draw();
}
function activate(id) {
  S.activeId = id;
  store.set("activeId", id);
  S.zap = null;
  loadPlaylist(activePl());
}
function renderSettingsPage() {
  const s = S.settings;
  $("#page").innerHTML = '<div class="page"><h1>'.concat(t("Ayarlar"), "</h1>\n    <label>").concat(t("Dil"), '</label><select id="sLang">').concat(Object.keys(I18N.langs).map((k) => '<option value="'.concat(k, '" ').concat(k === I18N.lang ? "selected" : "", ">").concat(I18N.langs[k], "</option>")).join(""), "</select>\n    ").concat(PF.electron ? "<label>".concat(t("Xarici pleyer (boş qalsa, VLC avtomatik tapılır)"), '</label><input id="sExt" value="').concat(esc(s.extPlayer), '" placeholder="C:\\Program Files\\VideoLAN\\VLC\\vlc.exe">') : "", "\n    <label>").concat(t("Xtream canlı yayım formatı"), '</label><select id="sFmt"><option value="m3u8" ').concat(s.xtFormat === "m3u8" ? "selected" : "", ">").concat(t("HLS (.m3u8) — tövsiyə olunur"), '</option><option value="ts" ').concat(s.xtFormat === "ts" ? "selected" : "", '>MPEG-TS (.ts)</option></select>\n    <label class="chk"><input type="checkbox" id="sFs" ').concat(s.autoFs ? "checked" : "", "> ").concat(t("Kanal açılanda avtomatik tam ekran"), '</label>\n    <label class="chk"><input type="checkbox" id="sMaxQ" ').concat(s.maxQuality ? "checked" : "", "> ").concat(t("Həmişə ən yüksək keyfiyyət (piksel-piksel olmasın)"), '</label>\n    <div style="display:flex;gap:10px;margin-top:22px;flex-wrap:wrap">\n      <button class="primary" id="sSave">').concat(t("Yadda saxla"), '</button>\n      <button id="sEpg">').concat(t("EPG-ni yenilə"), "</button>\n      ").concat(PF.webos ? "" : '<button id="sExp">'.concat(t("Ehtiyat nüsxə (export)"), '</button>\n      <button id="sImp">').concat(t("Bərpa et (import)"), "</button>"), "\n    </div>\n    ").concat(PF.mobile ? "" : '<h1 style="margin-top:34px;font-size:18px">'.concat(t("Qısayollar"), '</h1>\n    <div style="color:var(--muted);line-height:2">').concat(t(PF.tv ? "Pult: ↑↓←→ — gəzmək · OK — aç / tam ekran · CH+/CH− — kanal dəyiş · Rəqəmlər — kanal nömrəsi · Back — geri" : "PgUp / PgDn — kanal dəyiş · F və ya iki klik — tam ekran · Esc — çıx · Space — pauza · M — səssiz · Ctrl+F — axtar · ↑/↓ (tam ekranda) — kanal dəyiş"), "</div>"), '\n    <p style="color:var(--muted);margin-top:30px">').concat(t("Huso TV yalnız pleyerdir, heç bir kanal təqdim etmir. Öz IPTV pleylistinizi əlavə edin."), "</p></div>");
  $("#sLang").onchange = (e) => I18N.set(e.target.value);
  $("#sSave").onclick = () => {
    const fmtChanged = $("#sFmt").value !== s.xtFormat;
    Object.assign(s, { extPlayer: $("#sExt") ? $("#sExt").value.trim() : s.extPlayer, xtFormat: $("#sFmt").value, autoFs: $("#sFs").checked, maxQuality: $("#sMaxQ").checked });
    saveSettings();
    toast(t("Yadda saxlandı"));
    if (fmtChanged && activePl() && activePl().type === "xtream") loadPlaylist(activePl());
  };
  $("#sEpg").onclick = () => {
    const pl = activePl();
    if (pl) loadPlaylist(pl);
  };
  if ($("#sExp")) $("#sExp").onclick = () => {
    const data = JSON.stringify({ app: "huso-tv", v: 1, playlists: S.playlists, favs: S.favs, settings: S.settings }, null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    a.download = "huso-tv-backup.json";
    a.click();
  };
  if ($("#sImp")) $("#sImp").onclick = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".json";
    inp.onchange = () => __async(null, null, function* () {
      try {
        const d = JSON.parse(yield inp.files[0].text());
        if (d.app !== "huso-tv") throw new Error(t("fayl tanınmadı"));
        S.playlists = d.playlists || [];
        S.favs = d.favs || {};
        Object.assign(S.settings, d.settings || {});
        store.set("playlists", S.playlists);
        store.set("favs", S.favs);
        saveSettings();
        activate(S.playlists[0] ? S.playlists[0].id : null);
        toast(t("Bərpa olundu"));
        renderSettingsPage();
      } catch (e) {
        toast(t("Bərpa alınmadı: ") + e.message);
      }
    });
    inp.click();
  };
}
$("#side").addEventListener("click", (e) => {
  const b = e.target.closest(".nav");
  if (b) setView(b.dataset.view);
});
$("#plSelect").onchange = (e) => {
  activate(e.target.value);
  if (S.view !== "live") setView("live");
};
$("#groups").onclick = (e) => {
  const g = e.target.closest(".grp");
  if (!g) return;
  S.group = g.dataset.g;
  renderGroups();
  $("#list").scrollTop = 0;
  $("#grid").scrollTop = 0;
  if (S.view === "movies" || S.view === "series") renderGrid();
  else renderList();
};
$("#list").addEventListener("scroll", () => requestAnimationFrame(paintRows));
$("#list").onclick = (e) => {
  const r = e.target.closest(".ch");
  if (r) play(S.shown[+r.dataset.i], S.shown.slice());
};
$("#list").ondblclick = (e) => {
  if (e.target.closest(".ch")) setFs(true);
};
$("#grid").onclick = (e) => {
  const c = e.target.closest(".card");
  if (!c) return;
  const it = gridItems[+c.dataset.i];
  if (S.view === "series") openSeries(it);
  else play(it, []);
};
let searchT;
$("#search").oninput = () => {
  clearTimeout(searchT);
  searchT = setTimeout(() => {
    $("#list").scrollTop = 0;
    S.view === "movies" || S.view === "series" ? renderGrid() : renderList();
  }, 120);
};
$("#modal").onclick = (e) => {
  if (e.target.id === "modal") hideModal();
};
$("#cPrev").onclick = () => zap(-1);
$("#cNext").onclick = () => zap(1);
$("#cPlay").onclick = () => video.paused ? video.play() : video.pause();
$("#cRew").onclick = () => seek(-10);
$("#cFwd").onclick = () => seek(10);
$("#cFs").onclick = () => setFs(!document.body.classList.contains("fs"));
const pipOk = document.pictureInPictureEnabled || video.webkitSupportsPresentationMode && video.webkitSupportsPresentationMode("picture-in-picture");
if (!pipOk || PF.android && !PF.ios) $("#cPip").classList.add("hidden");
$("#cPip").onclick = () => {
  try {
    if (video.webkitSetPresentationMode) video.webkitSetPresentationMode(video.webkitPresentationMode === "picture-in-picture" ? "inline" : "picture-in-picture");
    else if (document.pictureInPictureElement) document.exitPictureInPicture();
    else video.requestPictureInPicture();
  } catch (e) {
    toast(e.message || String(e));
  }
};
$("#cVol").value = S.settings.volume;
video.volume = S.settings.volume;
$("#cVol").oninput = (e) => {
  video.volume = +e.target.value;
  video.muted = false;
  S.settings.volume = video.volume;
  saveSettings();
};
$("#cAspect").onchange = (e) => video.style.objectFit = e.target.value;
$("#cQuality").onchange = (e) => {
  if (!hls) return;
  const v = +e.target.value;
  hls.currentLevel = v;
  if (v === -1) hls.nextLevel = -1;
  toast(v === -1 ? t("Keyfiyyət: Avto") : t("Keyfiyyət: {0}", qLabel(hls.levels[v].height, hls.levels[v].bitrate)), 1200);
  setTimeout(fillQuality, 50);
};
$("#cAudio").onchange = (e) => {
  const i = +e.target.value;
  if (hls) hls.audioTrack = i;
  else if (video.audioTracks) [...video.audioTracks].forEach((tr, k) => tr.enabled = k === i);
};
const openExt = () => __async(null, null, function* () {
  if (!S.current) return;
  const r = yield window.api.openExternal(S.current.url, S.settings.extPlayer);
  if (!r.ok) toast(t(r.error));
});
$("#cExt").onclick = openExt;
$("#vlcBtn").onclick = openExt;
$("#retryBtn").onclick = () => {
  chain = engineChain(S.current.url);
  tryIdx = 0;
  startEngine();
};
$("#favBtn").onclick = toggleFav;
video.ondblclick = () => setFs(!document.body.classList.contains("fs"));
video.onclick = () => {
  if (document.body.classList.contains("fs")) showOverlay();
};
let ctlT;
$("#playerWrap").addEventListener("mousemove", () => {
  $("#playerWrap").classList.add("showCtl");
  clearTimeout(ctlT);
  ctlT = setTimeout(() => $("#playerWrap").classList.remove("showCtl"), 2500);
});
document.addEventListener("keydown", (e) => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (e.ctrlKey && e.key.toLowerCase() === "f") {
    e.preventDefault();
    if (S.view !== "live" && S.view !== "movies" && S.view !== "series") setView("live");
    $("#search").focus();
    return;
  }
  if (e.key === "Escape" || e.keyCode === 461) {
    if (typing && PF.electron) {
      document.activeElement.blur();
      return;
    }
    e.preventDefault();
    if (!window.husoBack() && PF.webos) window.api.exit();
    return;
  }
  if (typing) return;
  const fs = document.body.classList.contains("fs");
  switch (e.key) {
    case "PageUp":
      e.preventDefault();
      zap(-1);
      break;
    case "PageDown":
      e.preventDefault();
      zap(1);
      break;
    case "ArrowUp":
      if (fs) {
        e.preventDefault();
        zap(-1);
      }
      break;
    case "ArrowDown":
      if (fs) {
        e.preventDefault();
        zap(1);
      }
      break;
    case "ArrowLeft":
      if (fs) {
        e.preventDefault();
        seek(-10);
      }
      break;
    case "ArrowRight":
      if (fs) {
        e.preventDefault();
        seek(10);
      }
      break;
    case "f":
    case "F":
      setFs(!fs);
      break;
    case " ":
      e.preventDefault();
      video.paused ? video.play() : video.pause();
      break;
    case "m":
    case "M":
      video.muted = !video.muted;
      toast(t(video.muted ? "Səssiz" : "Səs açıq"), 1e3);
      break;
    case "i":
    case "I":
      showOverlay();
      break;
  }
});
window.addEventListener("resize", () => {
  if (PF.electron && !document.fullscreenElement && !window.matchMedia("(display-mode: fullscreen)").matches && document.body.classList.contains("fs") && window.innerHeight < screen.height - 50) document.body.classList.remove("fs");
  paintRows();
});
let fsByRotate = false, wasLandscape = innerWidth > innerHeight;
window.addEventListener("resize", () => {
  if (!PF.mobile) return;
  const landscape = innerWidth > innerHeight;
  if (landscape === wasLandscape) return;
  wasLandscape = landscape;
  const fs = document.body.classList.contains("fs");
  if (landscape && innerHeight < 600 && !fs && S.current) {
    fsByRotate = true;
    setFs(true);
  } else if (!landscape && fs && fsByRotate) {
    fsByRotate = false;
    setFs(false);
  }
});
setInterval(() => {
  paintRows();
  renderInfo();
}, 6e4);
(function boot() {
  if (!PF.electron) $("#search").placeholder = t("Axtar…");
  if (PF.web && !PF.android) {
    $("#cExt").classList.add("hidden");
    $("#vlcBtn").classList.add("hidden");
  }
  if (PF.android) {
    $("#vlcBtn").textContent = t("Xarici pleyerdə aç");
    if (AndroidBridge.setLang) AndroidBridge.setLang(I18N.lang);
  }
  if (!activePl() && S.playlists[0]) S.activeId = S.playlists[0].id;
  render();
  if (activePl()) loadPlaylist(activePl());
  else setView("playlists");
})();
