# AZ / TR / RU IPTV siyahısını qurur: yalnız son yoxlamada işlək olan linklər
import json, re, time, collections, http.client, urllib.error, urllib.request

RAW = "https://raw.githubusercontent.com/"
SOURCES = {
    "Azərbaycan": RAW + "iptv-org/iptv/master/streams/az.m3u",
    "Türkiyə":    RAW + "iptv-org/iptv/master/streams/tr.m3u",
    "Rusiya":     RAW + "iptv-org/iptv/master/streams/ru.m3u",
}
FREETV = RAW + "Free-TV/IPTV/master/playlist.m3u8"
FREETV_GROUPS = {"Azerbaijan": "Azərbaycan", "Turkey": "Türkiyə", "Russia": "Rusiya"}
HEALTH = RAW + "dearbulut/iptv/state/health.json"
LOGOS = RAW + "iptv-org/database/master/data/logos.csv"
MIN_SCORE = 60
# Kanal əvəzinə reklam yayımlayan serverlər
BAD_HOSTS = ["cinerama.uz"]

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "iptv-builder"})
    # GitHub bəzən anlıq 503 qaytarır: fasilə ilə təkrar yoxla
    for wait in (5, 15, 30, 60, None):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read().decode("utf-8", "ignore")
        except (OSError, http.client.HTTPException) as e:
            permanent = isinstance(e, urllib.error.HTTPError) and e.code < 500 and e.code != 429
            if permanent or wait is None:
                raise
            print(f"{url}: {e}, {wait} s sonra təkrar", flush=True)
            time.sleep(wait)

def parse(text):
    out, lines, i = [], text.splitlines(), 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("#EXTINF"):
            extra, j = [], i + 1
            while j < len(lines) and lines[j].startswith("#"):
                extra.append(lines[j]); j += 1
            if j < len(lines) and lines[j].strip():
                g = re.search(r'group-title="([^"]*)"', line)
                t = re.search(r'tvg-id="([^"]*)"', line)
                out.append({"extinf": line, "extra": extra, "url": lines[j].strip(),
                            "name": line.split(",", 1)[-1].strip(),
                            "group": g.group(1) if g else "", "tid": t.group(1) if t else ""})
            i = j + 1
        else:
            i += 1
    return out

def key(s):
    if s["tid"]:
        return s["tid"].split("@")[0].lower()
    n = re.sub(r"\[.*?\]|\(.*?\)", "", s["name"]).lower()
    n = re.sub(r"\b(hd|sd|fhd|4k)\b", "", n)
    return re.sub(r"[^a-z0-9а-яçəğıöşü]", "", n)

def clean(n):
    n = re.sub(r"\s*\[(Geo-blocked|Not 24/7)\]", "", n)
    return re.sub(r"[ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ]", "", n).strip()

health = {h["url"]: h for h in json.loads(get(HEALTH))}

# Loqolar: kanal id -> ən yaxşı loqo (in_use, ən böyük)
import csv, io
logos = {}
try:
    for r in csv.DictReader(io.StringIO(get(LOGOS))):
        cid = r["channel"].lower()
        size = int(r["width"] or 0) * int(r["height"] or 0)
        score = (r["in_use"].upper() == "TRUE", r["feed"] == "", r["format"] != "SVG", size)
        if cid not in logos or score > logos[cid][0]:
            logos[cid] = (score, r["url"])
except Exception as e:
    print("logos skipped:", e)

# blacklist.txt: hər sətirdə bir kanal adı (böyük-kiçik hərf fərqi yoxdur, "(1080p)" yazmaq lazım deyil)
import os
BLACK = set()
if os.path.exists("blacklist.txt"):
    for ln in open("blacklist.txt", encoding="utf-8"):
        ln = ln.strip()
        if ln and not ln.startswith("#"):
            BLACK.add(re.sub(r"\s*\(.*?\)", "", ln).strip().lower())

def blocked(s):
    return re.sub(r"\s*\(.*?\)", "", clean(s["name"])).strip().lower() in BLACK
cands = collections.defaultdict(list)
for label, url in SOURCES.items():
    cands[label] += parse(get(url))
for s in parse(get(FREETV)):
    if s["group"] in FREETV_GROUPS:
        cands[FREETV_GROUPS[s["group"]]].append(s)

lines = ["#EXTM3U"]
for label in ["Azərbaycan", "Türkiyə", "Rusiya"]:
    groups = collections.defaultdict(list)
    for s in cands[label]:
        if not blocked(s) and not any(b in s["url"] for b in BAD_HOSTS):
            groups[key(s)].append(s)
    chosen = []
    for ss in groups.values():
        ss = [s for s in ss if "youtube.com" not in s["url"]]
        ok = [(s, health[s["url"]]) for s in ss
              if s["url"] in health and health[s["url"]]["status"] == "online"
              and health[s["url"]]["score"] >= MIN_SCORE]
        if ok:
            # Əvvəl etibarlılıq (bal 90+), sonra ən yüksək keyfiyyət, sonra bal
            def quality(x):
                s, h = x
                height = (h.get("media") or {}).get("height") or 0
                if not height:
                    m = re.search(r"\((\d{3,4})[pi]\)", s["name"])
                    height = int(m.group(1)) if m else 0
                return (h["score"] >= 90, height, h["score"])
            chosen.append(max(ok, key=quality)[0])
        elif label == "Azərbaycan" and ss:
            # Yerli kanallar xaricdən bloklanır, amma Azərbaycanda açılır:
            # əvvəl "blocked", sonra yoxlanmamış, sonra qalanlar
            def rank(s):
                h = health.get(s["url"])
                if h is None:
                    return 1
                return {"blocked": 0, "timeout": 2, "error": 2}.get(h["status"], 3)
            chosen.append(min(ss, key=rank))
    chosen.sort(key=lambda s: clean(s["name"]).lower())
    for s in chosen:
        head = re.sub(r'\s*group-title="[^"]*"', "", s["extinf"]).rsplit(",", 1)[0].rstrip()
        if 'tvg-logo="' not in head or 'tvg-logo=""' in head:
            cid = s["tid"].split("@")[0].lower()
            if cid in logos:
                head = re.sub(r'\s*tvg-logo="[^"]*"', "", head) + f' tvg-logo="{logos[cid][1]}"'
        lines.append(f'{head} group-title="{label}",{clean(s["name"])}')
        lines += s["extra"]
        lines.append(s["url"])
    print(label, len(chosen))

if len(lines) < 50:
    raise SystemExit("Too few channels, keeping the old list")
open("azrutr.m3u", "w", encoding="utf-8").write("\n".join(lines) + "\n")
