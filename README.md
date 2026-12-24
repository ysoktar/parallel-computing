# Paralel Hesaplama: ders notları ve sınav hazırlığı

BİL 455/533 Paralel Hesaplama (TOBB ETÜ) için iki dilli (Türkçe/İngilizce) etkileşimli bir çalışma sitesi. Ders
slaytlarını (Lecture 1–8), alıştırmaları ve ders notlarını sırasıyla izler.

**Site:** https://ysoktar.github.io/parallel-computing/ (İngilizcesi: `/en/`)

## İçerik

| Bölüm | Sayfalar |
|---|---|
| Başlangıç | genel bakış, sözlük (sayfalardaki altı kesikli çizili terimler buraya bağlanır) |
| Lecture 1–3 | çok çekirdekli sistemler ve performans yasaları, PCAM ve program desenleri, C++ thread'leri ve senkronizasyon |
| Lecture 4–8 (CUDA) | GPU ve SIMT, indeksleme ve warp'lar, tiling, bellek türleri, texture, coalescing ve transpose, hata kontrolü ve dallanma, reduction, warp shuffle, stream'ler ve managed bellek |
| Pratik ve sınav hazırlığı | indeks ve coalescing lab, hesap soruları ve formüller, CUDA tekrarı ve zor sorular, kod yazmalı deneme sınavı, A4 kopya kâğıdı (CUDA), geçmiş sınavlar |

Her ders birkaç alt sayfadan oluşur. Her alt sayfa sınama sorularıyla biter, her dersin son sayfası da özet ve açık
uçlu sorulardır. Sınav hazırlığında her türden yalnızca bir sayfa var; tarihli bilgiler (hangi sınavda ne çıktı,
sınavın biçimi) yalnızca **Geçmiş sınavlar** sayfasında bulunur.

## Özellikler

- **Arama**: sağ üstteki düğme, `/` ya da `Ctrl+K` bütün sayfalarda, bölüm başlıklarında ve sözlükte arar. Türkçe
  karakterler ve büyük/küçük harf fark etmez.
- **Etkileşimli araçlar**: Amdahl, halo, race condition, thread–matris indeksi, tiled matmul, pitch, coalescing, bank,
  transpose, bariyer; kodla bağlantılı vurgulama.
- **Kod çalıştırma**: aşağıya bakın.
- **Çevrimdışı**: site bir kez açıldıktan sonra uygulama olarak yüklenebilir ve internetsiz çalışır. Ana sayfadaki
  bağlantıdan bütün site ZIP olarak indirilebilir; açıp `index.html`'e çift tıklamak yeter.
- **İki dil**: EN/TR düğmesi aynı sayfanın diğer dildeki hâline, aynı bölüme gider.
- **Eski adresler**: adı değişen sayfaların eski adresleri (ör. `final-calc.html`) 404 sayfası üzerinden yeni adrese
  yönlenir.

## Kodları çalıştırma

Sitedeki her kod bloğu `site/code/` altındaki tam bir programa bağlıdır (blokta gösterilen kod programda satır satır
vardır; testler bunu kontrol eder). ▶ Çalıştır düğmesi programı **sayfayı görüntüleyen bilgisayarda** derleyip
çalıştırır: `site/tools/runner.py` (Python 3, bağımlılıksız) indirilip `python3 runner.py` ile başlatılır;
127.0.0.1:7457'yi dinler ve sadece sitenin kendi isteklerini kabul eder. C/C++ `g++`/`clang++` ile CPU'da, CUDA `nvcc`
ile GPU'da çalışır. ✎ Düzenle ile kaynak, derleyici bayrakları ve program argümanları değiştirilebilir.

## Geliştirme

Node 20 veya üstü gerekir; bağımlılık yok.

```sh
npm run dev           # site/ klasörünü http://localhost:8000 adresinde sunar (değişiklikler yenileyince görünür)
npm start             # build alır ve dist/ klasörünü GitHub Pages'teki gibi sunar (404 yönlendirmesi dahil)
npm test              # site yapısı: iki dilde sayfalar, bağlantılar, çapalar, kod blokları, üretilen dosyalar
npm run lint          # oxlint ile JS denetimi
npm run build         # yayınlanacak siteyi, çevrimdışı önbellek listesini ve ZIP'i dist/ klasörüne yazar
npm run cheatsheet    # A4 kopya kâğıdını scripts/cheatsheet/cards.mjs dosyasından yeniden üretir
npm run search-index  # arama dizinini (site/js/search-index.js) sayfa başlıklarından yeniden üretir
```

Üretilen iki dosya (kopya kâğıdı ve arama dizini) güncel değilse `npm test` hata verir ve hangi komutun
çalıştırılacağını söyler.

### Yeni sayfa eklemek

1. `site/js/layout.js` içindeki `NAV` listesine `{ id, title, title_en, ... }` girdisini ekleyin.
2. `site/<id>.html` ve `site/en/<id>.html` dosyalarını mevcut bir sayfadan kopyalayıp `data-page="<id>"` verin. İki
   dilde h2/h3 başlıkları, sınama soruları ve araçlar aynı sayıda olmalı (testler kontrol eder).
3. Kod bloğu ekliyorsanız `data-run` ile `site/code/` altındaki bir programa bağlayın.
4. `npm run search-index`, ardından `npm test`.

Bir sayfanın adını değiştirirseniz eski adını `scripts/404.html` içindeki `MOVED` listesine ekleyin.

## Yerleşim

| Yol | İçerik |
|---|---|
| `site/*.html`, `site/en/*.html` | Türkçe ve İngilizce sayfalar (aynı dosya adları) |
| `site/js/layout.js` | menü, başlık, içindekiler, sınama soruları, kod renklendirme; site haritası (`NAV`) |
| `site/js/search.js`, `search-index.js` | arama penceresi ve üretilen dizin |
| `site/js/widgets.js`, `learning-widgets.js` | etkileşimli araçlar |
| `site/js/glossary-data.js` | sözlük: terimler, tanımlar, sayfalarda eşleşme kalıpları |
| `site/js/mock-exam*.js`, `exam-*.js` | deneme sınavı ve lab |
| `site/code/` | sayfalardaki kod bloklarının tam programları |
| `site/sw.js`, `manifest.webmanifest` | çevrimdışı çalışma ve uygulama olarak yükleme |
| `scripts/` | build, yerel sunucu, kopya kâğıdı ve arama dizini üreticileri, 404 sayfası, görsel denetim |
| `test/` | `node --test` testleri |
| `.claude/skills/verify-site/` | siteyi gerçek tarayıcıda (Playwright) sürüp kontrol eden betikler |
| `.github/workflows/` | test, build ve GitHub Pages'e yayın; görsel denetim |

## Yayın

İş akışı her push'ta test ve build yapar; yalnızca `main` dalından yayın yapar (**Settings → Pages → Source: GitHub
Actions**). Site `https://<owner>.github.io/parallel-computing/` adresinde yayınlanır.
