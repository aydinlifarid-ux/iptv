(function(root) {
  var D = {
    "Canlı TV": ["Прямой эфир", "Live TV"],
    "Filmlər": ["Фильмы", "Movies"],
    "Seriallar": ["Сериалы", "Series"],
    "Sevimlilər": ["Избранное", "Favorites"],
    "Son baxılan": ["Недавние", "Recent"],
    "Pleylistlər": ["Плейлисты", "Playlists"],
    "Ayarlar": ["Настройки", "Settings"],
    "Aktiv pleylist": ["Активный плейлист", "Active playlist"],
    "Qruplar": ["Группы", "Groups"],
    "Kateqoriyalar": ["Категории", "Categories"],
    "Axtar…": ["Поиск…", "Search…"],
    "Axtar…  (Ctrl+F)": ["Поиск…  (Ctrl+F)", "Search…  (Ctrl+F)"],
    "Yayım açılmadı": ["Не удалось открыть поток", "Stream failed to open"],
    "Yenidən cəhd": ["Повторить", "Retry"],
    "VLC-də aç": ["Открыть в VLC", "Open in VLC"],
    "Kanal seçin": ["Выберите канал", "Choose a channel"],
    "Əvvəlki kanal (PgUp)": ["Предыдущий канал (PgUp)", "Previous channel (PgUp)"],
    "Pauza (Space)": ["Пауза (Space)", "Pause (Space)"],
    "Növbəti kanal (PgDn)": ["Следующий канал (PgDn)", "Next channel (PgDn)"],
    "Səs": ["Громкость", "Volume"],
    "Keyfiyyət": ["Качество", "Quality"],
    "Səs treki": ["Аудиодорожка", "Audio track"],
    "Ekran nisbəti": ["Соотношение сторон", "Aspect ratio"],
    "Avto": ["Авто", "Auto"],
    "Avto ({0})": ["Авто ({0})", "Auto ({0})"],
    "Uzat": ["Растянуть", "Stretch"],
    "Doldur": ["Заполнить", "Fill"],
    "Xarici pleyerdə aç": ["Открыть во внешнем плеере", "Open in external player"],
    "Tam ekran (F)": ["Полный экран (F)", "Fullscreen (F)"],
    "Sevimlilərə əlavə et": ["Добавить в избранное", "Add to favorites"],
    "Digər": ["Другое", "Other"],
    "İstifadəçi adı və ya şifrə yanlışdır": ["Неверный логин или пароль", "Wrong username or password"],
    "Yüklənir…": ["Загрузка…", "Loading…"],
    "Pleylist yüklənmədi:": ["Плейлист не загрузился:", "Playlist failed to load:"],
    "{0}: {1} kanal": ["{0}: каналов {1}", "{0}: {1} channels"],
    "EPG yükləndi ({0} kanal)": ["EPG загружен (каналов: {0})", "EPG loaded ({0} channels)"],
    "EPG yüklənmədi: ": ["EPG не загрузился: ", "EPG failed to load: "],
    "Əvvəlcə pleylist əlavə edin": ["Сначала добавьте плейлист", "Add a playlist first"],
    "Hamısı": ["Все", "All"],
    "Pleylist yüklənir…": ["Загрузка плейлиста…", "Loading playlist…"],
    "Pleylist yoxdur": ["Нет плейлиста", "No playlist"],
    "Pleylist yoxdur. «Pleylistlər» bölməsindən əlavə edin.": ["Нет плейлиста. Добавьте его в разделе «Плейлисты».", "No playlist. Add one in “Playlists”."],
    "Sevimli kanal yoxdur. Kanalı açıb ☆ düyməsini basın.": ["Нет избранных каналов. Откройте канал и нажмите ☆.", "No favorites yet. Open a channel and press ☆."],
    "Hələ heç nəyə baxılmayıb.": ["Вы ещё ничего не смотрели.", "Nothing watched yet."],
    "Heç nə tapılmadı.": ["Ничего не найдено.", "Nothing found."],
    "Filmlər yüklənir…": ["Загрузка фильмов…", "Loading movies…"],
    "Seriallar yüklənir…": ["Загрузка сериалов…", "Loading series…"],
    "Yüklənmədi: {0}": ["Не загрузилось: {0}", "Failed to load: {0}"],
    "+{0} daha — axtarışla daraldın": ["ещё +{0} — уточните поиском", "+{0} more — narrow it down with search"],
    "Mövsüm {0}": ["Сезон {0}", "Season {0}"],
    "Serial": ["Сериал", "Series"],
    "Yayım açılmadı.": ["Не удалось открыть поток.", "Stream failed to open."],
    "Kanal işləmir, ya da kodek (HEVC/AC3) dəstəklənmir. VLC-də açmağa cəhd edin.": ["Канал не работает или кодек (HEVC/AC3) не поддерживается. Попробуйте открыть в VLC.", "The channel is down or its codec (HEVC/AC3) is not supported. Try opening it in VLC."],
    "Kanal işləmir, ya da kodek (HEVC/AC3) dəstəklənmir.": ["Канал не работает или кодек (HEVC/AC3) не поддерживается.", "The channel is down or its codec (HEVC/AC3) is not supported."],
    "Trek {0}": ["Дорожка {0}", "Track {0}"],
    "Bu kanal üçün TV proqramı (EPG) yoxdur.": ["Для этого канала нет телепрограммы (EPG).", "No TV guide (EPG) for this channel."],
    "aktiv": ["активный", "active"],
    "M3U link": ["M3U ссылка", "M3U link"],
    "M3U fayl": ["M3U файл", "M3U file"],
    "Aç": ["Открыть", "Open"],
    "Düzəlt": ["Изменить", "Edit"],
    "Sil": ["Удалить", "Delete"],
    "Hələ pleylist yoxdur.": ["Плейлистов пока нет.", "No playlists yet."],
    "+ Pleylist əlavə et": ["+ Добавить плейлист", "+ Add playlist"],
    "«{0}» silinsin?": ["Удалить «{0}»?", "Delete “{0}”?"],
    "Pleylisti düzəlt": ["Изменить плейлист", "Edit playlist"],
    "Yeni pleylist": ["Новый плейлист", "New playlist"],
    "Ad": ["Название", "Name"],
    "Məs: Evdəki IPTV": ["Напр.: Домашнее IPTV", "E.g. Home IPTV"],
    "M3U linki": ["Ссылка M3U", "M3U link"],
    "Fayl": ["Файл", "File"],
    "Fayl seç…": ["Выбрать файл…", "Choose file…"],
    "Server (http://host:port)": ["Сервер (http://host:port)", "Server (http://host:port)"],
    "İstifadəçi adı": ["Логин", "Username"],
    "Şifrə": ["Пароль", "Password"],
    "EPG linki (XMLTV, istəyə görə)": ["Ссылка EPG (XMLTV, необязательно)", "EPG link (XMLTV, optional)"],
    "Boş qalsa, pleylistdəki istifadə olunur": ["Если пусто, берётся из плейлиста", "If empty, the playlist’s own is used"],
    "Yadda saxla": ["Сохранить", "Save"],
    "Ləğv et": ["Отмена", "Cancel"],
    "Pleylist": ["Плейлист", "Playlist"],
    "Düzgün link daxil edin (http…)": ["Введите правильную ссылку (http…)", "Enter a valid link (http…)"],
    "Fayl seçin": ["Выберите файл", "Choose a file"],
    "İstifadəçi adı və şifrəni yazın": ["Введите логин и пароль", "Enter username and password"],
    "Dil": ["Язык", "Language"],
    "Xarici pleyer (boş qalsa, VLC avtomatik tapılır)": ["Внешний плеер (если пусто, VLC находится автоматически)", "External player (if empty, VLC is found automatically)"],
    "Xtream canlı yayım formatı": ["Формат прямого эфира Xtream", "Xtream live stream format"],
    "HLS (.m3u8) — tövsiyə olunur": ["HLS (.m3u8) — рекомендуется", "HLS (.m3u8) — recommended"],
    "Kanal açılanda avtomatik tam ekran": ["Полный экран при открытии канала", "Go fullscreen when a channel opens"],
    "EPG-ni yenilə": ["Обновить EPG", "Refresh EPG"],
    "Ehtiyat nüsxə (export)": ["Резервная копия (экспорт)", "Backup (export)"],
    "Bərpa et (import)": ["Восстановить (импорт)", "Restore (import)"],
    "Qısayollar": ["Горячие клавиши", "Shortcuts"],
    "PgUp / PgDn — kanal dəyiş · F və ya iki klik — tam ekran · Esc — çıx · Space — pauza · M — səssiz · Ctrl+F — axtar · ↑/↓ (tam ekranda) — kanal dəyiş": [
      "PgUp / PgDn — сменить канал · F или двойной клик — полный экран · Esc — выход · Space — пауза · M — без звука · Ctrl+F — поиск · ↑/↓ (в полном экране) — сменить канал",
      "PgUp / PgDn — change channel · F or double-click — fullscreen · Esc — exit · Space — pause · M — mute · Ctrl+F — search · ↑/↓ (fullscreen) — change channel"
    ],
    "Pult: ↑↓←→ — gəzmək · OK — aç / tam ekran · CH+/CH− — kanal dəyiş · Rəqəmlər — kanal nömrəsi · Back — geri": [
      "Пульт: ↑↓←→ — навигация · OK — открыть / полный экран · CH+/CH− — сменить канал · Цифры — номер канала · Back — назад",
      "Remote: ↑↓←→ — navigate · OK — open / fullscreen · CH+/CH− — change channel · Digits — channel number · Back — back"
    ],
    "Huso TV yalnız pleyerdir, heç bir kanal təqdim etmir. Öz IPTV pleylistinizi əlavə edin.": ["Huso TV — только плеер и не предоставляет каналов. Добавьте свой IPTV-плейлист.", "Huso TV is only a player and provides no channels. Add your own IPTV playlist."],
    "Yadda saxlandı": ["Сохранено", "Saved"],
    "fayl tanınmadı": ["файл не распознан", "file not recognised"],
    "Bərpa olundu": ["Восстановлено", "Restored"],
    "Bərpa alınmadı: ": ["Не удалось восстановить: ", "Restore failed: "],
    "Həmişə ən yüksək keyfiyyət (piksel-piksel olmasın)": ["Всегда максимальное качество (без пикселей)", "Always highest quality (no pixelation)"],
    "Keyfiyyət: Avto": ["Качество: Авто", "Quality: Auto"],
    "Keyfiyyət: {0}": ["Качество: {0}", "Quality: {0}"],
    "Səssiz": ["Без звука", "Muted"],
    "Səs açıq": ["Звук включён", "Sound on"],
    "Şəbəkə xətası": ["Ошибка сети", "Network error"],
    "Vaxt bitdi": ["Время ожидания истекло", "Timed out"],
    "gzip dəstəklənmir": ["gzip не поддерживается", "gzip is not supported"],
    "Fayl çox böyükdür, M3U linkindən istifadə edin.": ["Файл слишком большой, используйте ссылку M3U.", "File too large, use an M3U link."],
    "Fayl tapılmadı, yenidən seçin": ["Файл не найден, выберите снова", "File not found, choose it again"],
    "Bu cihazda xarici pleyer yoxdur": ["На этом устройстве нет внешнего плеера", "No external player on this device"],
    "Kanal: {0}": ["Канал: {0}", "Channel: {0}"],
    "Bu kanalda geri çəkmək olmur": ["На этом канале перемотка недоступна", "Rewind is not available on this channel"],
    "Canlı": ["Прямой эфир", "Live"],
    "10 san. geri (←)": ["Назад 10 с (←)", "Back 10 s (←)"],
    "10 san. irəli (→)": ["Вперёд 10 с (→)", "Forward 10 s (→)"],
    "Kiçik pleyer": ["Мини-плеер", "Mini player"],
    "Belə kanal yoxdur": ["Такого канала нет", "No such channel"],
    "VLC tapılmadı. Ayarlarda xarici pleyerin yolunu göstərin.": ["VLC не найден. Укажите путь к внешнему плееру в настройках.", "VLC not found. Set the external player path in Settings."]
  };
  var LANGS = { az: "Azərbaycanca", ru: "Русский", en: "English" };
  var col = { ru: 0, en: 1 };
  function detect() {
    var saved = null;
    try {
      saved = JSON.parse(localStorage.getItem("huso.lang"));
    } catch (e) {
    }
    if (saved && LANGS[saved]) return saved;
    var nav = (navigator.languages && navigator.languages[0] || navigator.language || "az").toLowerCase();
    if (nav.indexOf("ru") === 0 || nav.indexOf("uk") === 0 || nav.indexOf("be") === 0 || nav.indexOf("kk") === 0) return "ru";
    return "az";
  }
  var lang = detect();
  function t(s) {
    var row = lang !== "az" && D[s];
    var r = row ? row[col[lang]] : s;
    var args = arguments;
    return String(r).replace(/\{(\d)\}/g, function(_, i) {
      var v = args[+i + 1];
      return v === void 0 ? "" : v;
    });
  }
  function translateDom(rootEl) {
    if (lang === "az") return;
    var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null, false), n, list = [];
    while (n = walker.nextNode()) list.push(n);
    list.forEach(function(node) {
      var k = node.nodeValue.trim();
      if (k && D[k]) node.nodeValue = node.nodeValue.replace(k, t(k));
    });
    Array.prototype.forEach.call(rootEl.querySelectorAll("[title],[placeholder]"), function(el) {
      ["title", "placeholder"].forEach(function(a) {
        var v = el.getAttribute(a);
        if (v && D[v]) el.setAttribute(a, t(v));
      });
    });
  }
  function setLang(l) {
    if (!LANGS[l]) return;
    localStorage.setItem("huso.lang", JSON.stringify(l));
    location.reload();
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { D };
    return;
  }
  root.t = t;
  root.I18N = { lang, langs: LANGS, set: setLang, translateDom };
  document.documentElement.lang = lang;
  if (document.body) translateDom(document.body);
})(this);
