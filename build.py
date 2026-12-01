# AZ / TR / RU IPTV siyahısını qurur: yalnız son yoxlamada işlək olan linklər
import json, re, collections, urllib.request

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
CHANNELS = RAW + "iptv-org/database/master/data/channels.csv"
FEEDS = RAW + "iptv-org/database/master/data/feeds.csv"
SPORT_LANGS = {"rus", "tur", "aze"}
SPORT_GROUP = "İdman"
# idman kanalları üçün daha yumşaq hədd: oyun günü zəif link də heç nədən yaxşıdır
SPORT_MIN_SCORE = 30
SPORT_RE = re.compile(r"(spor|sport|idman|futbol|football|soccer|матч|спорт|футбол)", re.I)
MIN_SCORE = 60
# Kanal əvəzinə reklam yayımlayan serverlər
BAD_HOSTS = ["cinerama.uz"]

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "iptv-builder"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read().decode("utf-8", "ignore")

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

# iptv-org bazasında "sports" kateqoriyalı kanallar
SPORT_IDS = set()
# başqa ölkələrin rusca / türkcə / azərbaycanca idman kanalları: id -> ölkə kodu
EXTRA_SPORT = {}
try:
    langs = collections.defaultdict(set)
    for r in csv.DictReader(io.StringIO(get(FEEDS))):
        langs[r["channel"].lower()].update((r.get("languages") or "").split(";"))
    for r in csv.DictReader(io.StringIO(get(CHANNELS))):
        if "sports" not in (r.get("categories") or "").split(";"):
            continue
        cid = r["id"].lower(); SPORT_IDS.add(cid)
        lg = langs.get(cid, set())
        # ərəb dilli və çoxdilli (Eurosport kimi) kanalların linki adətən başqa dildədir
        if (r["country"] not in ("AZ", "TR", "RU") and not r["closed"] and lg & SPORT_LANGS
                and "ara" not in lg and len(lg) <= 3):
            EXTRA_SPORT[cid] = r["country"].lower()
except Exception as e:
    print("channels skipped:", e)

def is_sport(s):
    return s["tid"].split("@")[0].lower() in SPORT_IDS or bool(SPORT_RE.search(clean(s["name"])))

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

picked = {}
for label in ["Azərbaycan", "Türkiyə", "Rusiya"]:
    groups = collections.defaultdict(list)
    for s in cands[label]:
        if not blocked(s) and not any(b in s["url"] for b in BAD_HOSTS):
            groups[key(s)].append(s)
    chosen = []
    for ss in groups.values():
        ss = [s for s in ss if "youtube.com" not in s["url"]]
        need = SPORT_MIN_SCORE if any(is_sport(s) for s in ss) else MIN_SCORE
        ok = [(s, health[s["url"]]) for s in ss
              if s["url"] in health and health[s["url"]]["status"] == "online"
              and health[s["url"]]["score"] >= need]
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
    picked[label] = chosen
    print(label, len(chosen))

# İdman qovluğu ən yuxarıda: 3 ölkə qovluğunda OLMAYAN, rusca/türkcə/azərbaycanca idman kanalları
have = {key(s) for l in picked for s in picked[l]}
sgroups = collections.defaultdict(list)
for cc in sorted(set(EXTRA_SPORT.values())):
    try:
        for s in parse(get(RAW + f"iptv-org/iptv/master/streams/{cc}.m3u")):
            cid = s["tid"].split("@")[0].lower()
            if cid in EXTRA_SPORT and key(s) not in have and not blocked(s) and "youtube.com" not in s["url"]:
                sgroups[key(s)].append(s)
    except Exception as e:
        print("streams", cc, "skipped:", e)
sport = []
for ss in sgroups.values():
    hs = [(s, health.get(s["url"]) or {}) for s in ss]
    ok = [x for x in hs if x[1].get("status") == "online" and x[1].get("score", 0) >= SPORT_MIN_SCORE]
    # xaricdən bloklanan (məs. Setanta Eurasia Qafqaz/Mərkəzi Asiya üçündür) Azərbaycanda aça bilər
    ok = ok or [x for x in hs if x[1].get("status") == "blocked" and x[1].get("score", 0) >= 50]
    if ok:
        sport.append(max(ok, key=lambda x: (x[1]["score"] >= 90, (x[1].get("media") or {}).get("height") or 0, x[1]["score"]))[0])
sport.sort(key=lambda s: clean(s["name"]).lower())
picked = {SPORT_GROUP: sport, **picked}
print(SPORT_GROUP, len(sport))

lines = ["#EXTM3U"]
for label, chosen in picked.items():
    for s in chosen:
        head = re.sub(r'\s*group-title="[^"]*"', "", s["extinf"]).rsplit(",", 1)[0].rstrip()
        if 'tvg-logo="' not in head or 'tvg-logo=""' in head:
            cid = s["tid"].split("@")[0].lower()
            if cid in logos:
                head = re.sub(r'\s*tvg-logo="[^"]*"', "", head) + f' tvg-logo="{logos[cid][1]}"'
        lines.append(f'{head} group-title="{label}",{clean(s["name"])}')
        lines += s["extra"]
        lines.append(s["url"])

if len(lines) < 50:
    raise SystemExit("Too few channels, keeping the old list")
open("azrutr.m3u", "w", encoding="utf-8").write("\n".join(lines) + "\n")
