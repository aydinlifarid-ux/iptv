(function(root) {
  function unescapeXml(s) {
    return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function(_, n) {
      return String.fromCharCode(+n);
    }).replace(/&amp;/g, "&");
  }
  function parseTime(t) {
    var m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/.exec(t || "");
    if (!m) return 0;
    var ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    if (m[7]) {
      var sign = m[7][0] === "-" ? -1 : 1;
      ms -= sign * (+m[7].slice(1, 3) * 60 + +m[7].slice(3, 5)) * 6e4;
    }
    return ms;
  }
  function parseXmltv(xml) {
    var now = Date.now(), from = now - 6 * 36e5, to = now + 36 * 36e5;
    var progs = {}, names = {}, m;
    var chRe = /<channel\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/channel>/g;
    while (m = chRe.exec(xml)) {
      var dn = /<display-name[^>]*>([\s\S]*?)<\/display-name>/.exec(m[2]);
      if (dn) names[unescapeXml(dn[1]).trim().toLowerCase()] = unescapeXml(m[1]);
    }
    var pRe = /<programme\s+([^>]*)>([\s\S]*?)<\/programme>/g;
    while (m = pRe.exec(xml)) {
      var a = m[1];
      var start = parseTime((/start="([^"]*)"/.exec(a) || [])[1]);
      var stop = parseTime((/stop="([^"]*)"/.exec(a) || [])[1]);
      if (stop < from || start > to) continue;
      var ch = unescapeXml((/channel="([^"]*)"/.exec(a) || [])[1] || "");
      var title = unescapeXml((/<title[^>]*>([\s\S]*?)<\/title>/.exec(m[2]) || [])[1] || "").trim();
      var desc = unescapeXml((/<desc[^>]*>([\s\S]*?)<\/desc>/.exec(m[2]) || [])[1] || "").trim();
      (progs[ch] = progs[ch] || []).push([start, stop, title, desc.slice(0, 600)]);
    }
    for (var k in progs) progs[k].sort(function(x, y) {
      return x[0] - y[0];
    });
    return { progs, names };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { parseXmltv };
  else root.parseXmltv = parseXmltv;
})(this);
