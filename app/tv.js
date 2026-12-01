(function() {
  var PF = window.PLATFORM || {};
  if (!PF.tv) return;
  var T = window.TV = { zone: "list", sel: 0, idx: { side: 0, groups: 0, grid: 0, info: 0 }, digits: "", dTimer: null };
  var q = function(s) {
    return document.querySelector(s);
  };
  var qa = function(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };
  var vis = function(el) {
    return !!el && el.offsetParent !== null && !el.disabled;
  };
  function els(zone) {
    switch (zone) {
      case "side":
        return qa("#side .nav").filter(vis);
      case "groups":
        return qa("#groups .grp");
      case "grid":
        return qa("#grid .card");
      case "info":
        return [q("#favBtn")].filter(vis);
      case "page":
        return focusables(q("#page"));
      case "modal":
        return focusables(q("#modalBox"));
    }
    return [];
  }
  function focusables(root) {
    return qa("button, input, select, .ep, [tabindex]", root).filter(vis);
  }
  function isPageView() {
    return S.view === "playlists" || S.view === "settings";
  }
  function isGrid() {
    return S.view === "movies" || S.view === "series";
  }
  function groupsVisible() {
    return vis(q("#groupsCol")) && qa("#groups .grp").length > 0;
  }
  function modalOpen() {
    return !q("#modal").classList.contains("hidden");
  }
  function clear() {
    qa(".tvf").forEach(function(e) {
      e.classList.remove("tvf");
    });
  }
  function mark() {
    clear();
    var z = T.zone;
    if (z === "list") {
      markList();
      return;
    }
    if (z === "search") {
      q("#search").focus();
      return;
    }
    if (z === "page" || z === "modal") {
      var cur = document.activeElement;
      var list = els(z);
      if (list.indexOf(cur) < 0 && list[0]) {
        list[0].focus();
        cur = list[0];
      }
      if (cur && cur.classList) {
        cur.classList.add("tvf");
        cur.scrollIntoView && cur.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    var l = els(z);
    if (!l.length) return;
    var i = Math.max(0, Math.min(T.idx[z] || 0, l.length - 1));
    T.idx[z] = i;
    l[i].classList.add("tvf");
    if (l[i].scrollIntoView) l[i].scrollIntoView({ block: "nearest" });
  }
  function markList() {
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    var r = q('#list .ch[data-i="' + T.sel + '"]');
    if (r) r.classList.add("tvf");
  }
  function scrollListTo(i) {
    var box = q("#list"), top = i * ROW;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (top + ROW > box.scrollTop + box.clientHeight) box.scrollTop = top + ROW - box.clientHeight;
    paintRows();
  }
  var origPaint = window.paintRows;
  window.paintRows = function() {
    origPaint();
    if (T.zone === "list") markList();
  };
  function setZone(z) {
    T.zone = z;
    if (z === "list") {
      if (!S.shown.length) {
        T.zone = groupsVisible() ? "groups" : "side";
        return mark();
      }
      T.sel = Math.max(0, Math.min(T.sel, S.shown.length - 1));
      scrollListTo(T.sel);
    }
    mark();
  }
  function sync() {
    if (modalOpen()) {
      if (T.zone !== "modal") {
        T.prev = T.zone;
        T.zone = "modal";
      }
      return;
    }
    if (T.zone === "modal") T.zone = isPageView() ? "page" : T.prev && T.prev !== "modal" ? T.prev : "list";
    if (isPageView() && ["groups", "list", "grid", "info", "search"].indexOf(T.zone) >= 0) T.zone = "page";
    if (!isPageView() && T.zone === "page") T.zone = "side";
    if (isGrid() && T.zone === "list") T.zone = "grid";
    if (!isGrid() && T.zone === "grid") T.zone = "list";
  }
  function spatial(list, cur, dir) {
    if (!cur || list.indexOf(cur) < 0) return list[0];
    var a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    var best = null, bestD = 1e9;
    list.forEach(function(el) {
      if (el === cur) return;
      var b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
      var dx = bx - ax, dy = by - ay, main, off, overlap;
      if (dir === "up") {
        if (b.bottom > a.top + 2) return;
        main = a.top - b.bottom;
        off = Math.abs(dx);
        overlap = b.left < a.right && b.right > a.left;
      } else if (dir === "down") {
        if (b.top < a.bottom - 2) return;
        main = b.top - a.bottom;
        off = Math.abs(dx);
        overlap = b.left < a.right && b.right > a.left;
      } else if (dir === "left") {
        if (b.right > a.left + 2) return;
        main = a.left - b.right;
        off = Math.abs(dy);
        overlap = b.top < a.bottom && b.bottom > a.top;
      } else {
        if (b.left < a.right - 2) return;
        main = b.left - a.right;
        off = Math.abs(dy);
        overlap = b.top < a.bottom && b.bottom > a.top;
      }
      var d = Math.max(0, main) * 3 + (overlap ? 0 : off + 200);
      if (d < bestD) {
        bestD = d;
        best = el;
      }
    });
    return best;
  }
  function gridCols() {
    var cards = els("grid");
    if (cards.length < 2) return 1;
    var top = cards[0].offsetTop, n = 0;
    while (n < cards.length && cards[n].offsetTop === top) n++;
    return n || 1;
  }
  function digit(d) {
    T.digits = (T.digits + d).slice(-4);
    toast(t("Kanal: {0}", T.digits), 1600);
    clearTimeout(T.dTimer);
    T.dTimer = setTimeout(function() {
      var n = +T.digits;
      T.digits = "";
      var list = S.channels, ch = null;
      for (var i = 0; i < list.length; i++) if (+list[i].num === n) {
        ch = list[i];
        break;
      }
      if (!ch) ch = list[n - 1];
      if (ch) play(ch, S.channels.slice());
      else toast(t("Belə kanal yoxdur"));
    }, 1500);
  }
  var K = {
    37: "left",
    38: "up",
    39: "right",
    40: "down",
    13: "ok",
    33: "chup",
    34: "chdown",
    427: "chup",
    428: "chdown",
    415: "play",
    19: "pause",
    413: "stop",
    10252: "playpause",
    179: "playpause",
    412: "rew",
    417: "ffwd"
  };
  function onKey(e) {
    var k = K[e.keyCode];
    if (e.keyCode >= 48 && e.keyCode <= 57 && !isTyping()) {
      digit(String(e.keyCode - 48));
      return stop(e);
    }
    if (!k) return;
    if (handle(k, e) !== false) stop(e);
  }
  function isTyping() {
    var a = document.activeElement;
    return a && a.tagName === "INPUT" && a.type !== "checkbox" && a.type !== "file";
  }
  function stop(e) {
    e.preventDefault();
    e.stopPropagation();
  }
  function handle(k, e) {
    sync();
    var fs = document.body.classList.contains("fs");
    if (k === "chup" || k === "chdown") {
      if (!S.current && S.shown[T.sel]) return play(S.shown[T.sel], S.shown.slice());
      zap(k === "chup" ? -1 : 1);
      var at2 = S.shown.indexOf(S.shown.filter(function(c2) {
        return S.current && c2.url === S.current.url;
      })[0]);
      if (at2 >= 0) {
        T.sel = at2;
        if (T.zone === "list") scrollListTo(at2);
      }
      return;
    }
    if (k === "play") return video.play();
    if (k === "pause") return video.pause();
    if (k === "playpause") return video.paused ? video.play() : video.pause();
    if (k === "stop") return fs ? setFs(false) : null;
    if (k === "rew" || k === "ffwd") return seek(k === "rew" ? -30 : 30);
    if (fs && T.ctl) return ctlKey(k);
    if (fs) {
      if (k === "left" || k === "right") return seek(k === "left" ? -10 : 10);
      if (k === "ok") return enterCtl();
      if (k === "up" || k === "down") {
        zap(k === "up" ? -1 : 1);
        var at = S.shown.indexOf(S.shown.filter(function(c2) {
          return S.current && c2.url === S.current.url;
        })[0]);
        if (at >= 0) T.sel = at;
      } else {
        showOverlay();
        q("#playerWrap").classList.add("showCtl");
        setTimeout(function() {
          q("#playerWrap").classList.remove("showCtl");
        }, 2500);
      }
      return;
    }
    var z = T.zone;
    if (z === "page" || z === "modal") {
      var cur = document.activeElement;
      if (k === "ok") {
        if (cur && (cur.tagName === "INPUT" || cur.tagName === "SELECT")) {
          if (cur.type === "checkbox") {
            cur.click();
            return;
          }
          return false;
        }
        if (cur && cur.click) {
          cur.click();
          setTimeout(function() {
            sync();
            mark();
          }, 60);
        }
        return;
      }
      if (isTyping() && (k === "left" || k === "right")) {
        var pos = cur.selectionStart, len = (cur.value || "").length;
        if (k === "left" && pos > 0 || k === "right" && pos < len) return false;
      }
      var next = spatial(els(z), cur, k);
      if (next) {
        next.focus();
        mark();
      } else if (k === "left" && z === "page") setZone("side");
      return;
    }
    if (z === "side") {
      var s = els("side");
      if (k === "up") T.idx.side = Math.max(0, T.idx.side - 1);
      else if (k === "down") T.idx.side = Math.min(s.length - 1, T.idx.side + 1);
      else if (k === "right") return setZone(isPageView() ? "page" : groupsVisible() ? "groups" : isGrid() ? "grid" : "list");
      else if (k === "ok") {
        var b = s[T.idx.side];
        if (b) b.click();
        setTimeout(function() {
          T.sel = 0;
          T.idx.groups = 0;
          T.idx.grid = 0;
          setZone(isPageView() ? "page" : groupsVisible() ? "groups" : isGrid() ? "grid" : "list");
        }, 80);
        return;
      }
      return mark();
    }
    if (z === "groups") {
      var g = els("groups");
      if (k === "up") T.idx.groups = Math.max(0, T.idx.groups - 1);
      else if (k === "down") T.idx.groups = Math.min(g.length - 1, T.idx.groups + 1);
      else if (k === "left") return setZone("side");
      else if (k === "right") return setZone(isGrid() ? "grid" : "list");
      else if (k === "ok") {
        if (g[T.idx.groups]) g[T.idx.groups].click();
        T.sel = 0;
        T.idx.grid = 0;
        return setZone(isGrid() ? "grid" : "list");
      }
      return mark();
    }
    if (z === "search") {
      if (k === "down") {
        q("#search").blur();
        T.sel = 0;
        return setZone("list");
      }
      if (k === "left" && q("#search").selectionStart === 0) {
        q("#search").blur();
        return setZone(groupsVisible() ? "groups" : "side");
      }
      return false;
    }
    if (z === "list") {
      var n = S.shown.length;
      if (k === "up") {
        if (T.sel === 0) return setZone("search");
        T.sel--;
      } else if (k === "down") T.sel = Math.min(n - 1, T.sel + 1);
      else if (k === "left") return setZone(groupsVisible() ? "groups" : "side");
      else if (k === "right") return els("info").length ? setZone("info") : null;
      else if (k === "ok") {
        var ch = S.shown[T.sel];
        if (!ch) return;
        if (S.current && S.current.url === ch.url) setFs(true);
        else play(ch, S.shown.slice());
        return;
      }
      scrollListTo(T.sel);
      return markList();
    }
    if (z === "grid") {
      var c = els("grid"), cols = gridCols(), i = T.idx.grid;
      if (k === "left") {
        if (i % cols === 0) return setZone(groupsVisible() ? "groups" : "side");
        i--;
      } else if (k === "right") i = Math.min(c.length - 1, i + 1);
      else if (k === "up") {
        if (i < cols) {
          T.zone = "search";
          return mark();
        }
        i -= cols;
      } else if (k === "down") i = Math.min(c.length - 1, i + cols);
      else if (k === "ok") {
        if (c[i]) c[i].click();
        return;
      }
      T.idx.grid = Math.max(0, i);
      return mark();
    }
    if (z === "info") {
      if (k === "left") return setZone("list");
      if (k === "ok") {
        var f = els("info")[0];
        if (f) f.click();
        return mark();
      }
      return;
    }
  }
  function ctls() {
    return [].slice.call(document.querySelectorAll("#controls button, #controls select")).filter(function(b) {
      return !b.classList.contains("hidden") && !b.disabled && b.offsetParent !== null && b.id !== "cExt";
    });
  }
  function paintCtl() {
    var c = ctls();
    T.ci = Math.max(0, Math.min(c.length - 1, T.ci));
    document.querySelectorAll("#controls .tvf").forEach(function(b) {
      b.classList.remove("tvf");
    });
    if (c[T.ci]) c[T.ci].classList.add("tvf");
  }
  function enterCtl() {
    T.ctl = true;
    showOverlay();
    q("#playerWrap").classList.add("showCtl");
    var c = ctls(), p = q("#cPlay");
    T.ci = Math.max(0, c.indexOf(p));
    paintCtl();
  }
  T.exitCtl = function() {
    T.ctl = false;
    q("#playerWrap").classList.remove("showCtl");
    document.querySelectorAll("#controls .tvf").forEach(function(b) {
      b.classList.remove("tvf");
    });
  };
  function ctlKey(k) {
    if (k === "left") {
      T.ci--;
      return paintCtl();
    }
    if (k === "right") {
      T.ci++;
      return paintCtl();
    }
    if (k === "up" || k === "down") return T.exitCtl();
    if (k !== "ok") return;
    var b = ctls()[T.ci];
    if (!b) return;
    if (b.tagName === "SELECT") {
      if (b.options.length < 2) return;
      b.selectedIndex = (b.selectedIndex + 1) % b.options.length;
      b.dispatchEvent(new Event("change"));
      if (b.id !== "cQuality") toast(b.options[b.selectedIndex].textContent, 1e3);
      setTimeout(paintCtl, 80);
    } else {
      b.click();
      if (!document.body.classList.contains("fs")) T.exitCtl();
      else setTimeout(paintCtl, 80);
    }
  }
  T.back = function() {
    sync();
    if (T.zone === "search") {
      q("#search").blur();
      setZone("list");
      return true;
    }
    if (T.zone === "info" || T.zone === "grid") {
      setZone(T.zone === "grid" && groupsVisible() ? "groups" : "list");
      return true;
    }
    if (T.zone === "list" && groupsVisible()) {
      setZone("groups");
      return true;
    }
    if (T.zone === "groups" || T.zone === "list") {
      setZone("side");
      return true;
    }
    if (T.zone === "page") {
      setZone("side");
      return true;
    }
    return false;
  };
  window.husoKey = function(k) {
    handle(k);
  };
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("click", function(e) {
    var r = e.target.closest && e.target.closest(".ch");
    if (r) {
      T.sel = +r.dataset.i;
      T.zone = "list";
      mark();
    }
  }, true);
  setTimeout(function() {
    sync();
    setZone(isPageView() ? "page" : "list");
  }, 300);
})();
