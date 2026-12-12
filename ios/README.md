# Huso Video — iPhone tətbiqi (orijinal YouTube, reklamsız)

Tətbiq orijinal **m.youtube.com** saytını öz içində açır və `yt/youtube-adfree.user.js` reklam blokunu hər səhifəyə yükləyir:
video reklamları silinir, lent reklamları gizlənir, sponsor hissələri ötürülür, ekran bağlı olanda səs davam edir.
Hesabınızla daxil ola bilərsiniz — abunələr, tarixçə yerində qalır.

## Hazır fayl
GitHub → bu repo → **Releases → ios-latest → HusoVideo.ipa**.
Hər dəyişiklikdən sonra GitHub Actions (`.github/workflows/ios.yml`) onu Mac-da avtomatik yığır.

## Quraşdırma (Windows kompüterlə, pulsuz Apple ID)
1. Kompüterə **iTunes** (apple.com saytından, Microsoft Store versiyası yox) və **Sideloadly** (sideloadly.io) quraşdırın.
2. `HusoVideo.ipa`-nı yükləyin, iPhone-u kabellə qoşun, telefonda “Bu kompüterə etibar et” basın.
3. Sideloadly-də `.ipa`-nı seçin, Apple ID-nizi yazın → **Start**.
4. iPhone-da: **Ayarlar → Məxfilik və Təhlükəsizlik → Developer Mode → aç** (telefon yenidən başlayır).
5. **Ayarlar → Ümumi → VPN və Cihaz idarəetməsi** → Apple ID-nizə **Etibar et**.
6. Ana ekranda **Huso Video** açın.

Pulsuz Apple ID ilə tətbiq **7 gündən bir** yenilənməlidir: Sideloadly-də eyni addımı təkrarlayın
(və ya Sideloadly-də “Automatic refresh” — kompüter eyni Wi-Fi-da açıq olanda özü yeniləyir).
