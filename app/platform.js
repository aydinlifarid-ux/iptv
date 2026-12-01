(function() {
  var ua = navigator.userAgent || "";
  var bridge = window.AndroidBridge || null;
  var P = window.PLATFORM = {
    electron: !!window.api,
    android: !!bridge,
    webos: /Web0S|webOS|NetCast/i.test(ua) || !!window.PalmSystem
  };
  P.ios = /iPhone|iPad|iPod/.test(ua) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  P.tv = P.webos || P.android && bridge.isTv();
  P.mobile = P.android && !P.tv || P.ios;
  P.web = !P.electron;
  if (P.tv) document.documentElement.classList.add("tv");
  if (P.mobile) document.documentElement.classList.add("mobile");
  if (P.webos) document.documentElement.classList.add("webos");
  if (P.ios) document.documentElement.classList.add("ios");
  if (P.electron) return;
  function xhr(url, binary) {
    return new Promise(function(resolve, reject) {
      var x = new XMLHttpRequest();
      x.open("GET", url, true);
      x.responseType = "arraybuffer";
      x.timeout = 6e4;
      x.onload = function() {
        if (x.status >= 200 && x.status < 300 || x.status === 0 && x.response && x.response.byteLength) resolve(new Uint8Array(x.response));
        else reject(new Error("HTTP " + x.status));
      };
      x.onerror = function() {
        reject(new Error(t("Şəbəkə xətası")));
      };
      x.ontimeout = function() {
        reject(new Error(t("Vaxt bitdi")));
      };
      x.send();
    });
  }
  function gunzip(u8) {
    if (!(u8[0] === 31 && u8[1] === 139)) return Promise.resolve(u8);
    if (window.DecompressionStream) {
      return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer().then(function(b) {
        return new Uint8Array(b);
      });
    }
    if (window.pako) return Promise.resolve(window.pako.ungzip(u8));
    return Promise.reject(new Error(t("gzip dəstəklənmir")));
  }
  function decode(u8) {
    if (window.TextDecoder) return new TextDecoder("utf-8").decode(u8);
    var s = "";
    for (var i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return decodeURIComponent(escape(s));
  }
  function fetchText(url) {
    return xhr(url).then(gunzip).then(decode);
  }
  var fileKey = function(id) {
    return "huso.file." + id;
  };
  window.api = {
    fetchText,
    fetchJson: function(url) {
      return fetchText(url).then(function(t2) {
        return JSON.parse(t2);
      });
    },
    openFile: function() {
      return new Promise(function(resolve) {
        var inp = document.createElement("input");
        inp.type = "file";
        inp.accept = ".m3u,.m3u8,.txt,audio/x-mpegurl,application/x-mpegurl,text/plain,*/*";
        inp.onchange = function() {
          var f = inp.files && inp.files[0];
          if (!f) return resolve(null);
          var r = new FileReader();
          r.onload = function() {
            var id = "f" + Date.now().toString(36);
            try {
              localStorage.setItem(fileKey(id), r.result);
            } catch (e) {
              alert(t("Fayl çox böyükdür, M3U linkindən istifadə edin."));
              return resolve(null);
            }
            resolve({ path: id, name: f.name, text: r.result });
          };
          r.readAsText(f);
        };
        inp.click();
      });
    },
    readFile: function(id) {
      var t2 = localStorage.getItem(fileKey(id));
      return t2 != null ? Promise.resolve(t2) : Promise.reject(new Error(t2("Fayl tapılmadı, yenidən seçin")));
    },
    loadEpg: function(url) {
      return fetchText(url).then(function(xml) {
        return window.parseXmltv(xml);
      });
    },
    openExternal: function(url) {
      if (bridge) {
        bridge.openExternal(url);
        return Promise.resolve({ ok: true });
      }
      return Promise.resolve({ ok: false, error: t("Bu cihazda xarici pleyer yoxdur") });
    },
    hasVlc: function() {
      return Promise.resolve(!!bridge);
    },
    toggleFullscreen: function(v) {
      var on = v === void 0 ? !document.body.classList.contains("fs") : !!v;
      if (bridge) bridge.setFullscreen(on);
      return Promise.resolve(on);
    },
    exit: function() {
      if (bridge) bridge.exit();
      else if (window.webOS && window.webOS.platformBack) window.webOS.platformBack();
      else window.close();
    }
  };
})();
