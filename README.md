# Paralel Hesaplama: ders notları ve sınav hazırlığı

BİL 455/533 Paralel Hesaplama (TOBB ETÜ) için iki dilli (Türkçe/İngilizce) etkileşimli bir çalışma sitesi. 2026 Güz
döneminde yazıldı; ders slaytlarını (Lecture 1–8), alıştırmaları ve ders notlarını sırasıyla izler. Sonraki dönemlerin
öğrencileri için düzenlendi: döneme özgü bilgiler (tarihler, hocanın duyuruları) "2026'da" diye tarihli not olarak kaldı.

- **Lecture 1–8**: çok çekirdekli sistemler ve performans, paralel program tasarımı, C++ thread'leri ve senkronizasyon,
  CUDA (indeksleme, warp'lar, tiling, bellek türleri, coalescing, transpose, hata kontrolü, dallanma, reduction, warp
  shuffle, stream'ler). Her alt sayfa sınama sorularıyla, her dersin son sayfası özet ve açık uçlu sorularla biter.
- **Etkileşimli araçlar**: Amdahl, halo, race condition, thread–matris indeksi, tiled matmul, pitch, coalescing, bank,
  transpose, bariyer; kodla bağlantılı vurgulama.
- **Pratik ve sınav hazırlığı** (her türden bir sayfa): indeks ve coalescing lab, hesap soruları ve formüller, CUDA
  tekrarı ve zor sorular, kod yazmalı deneme sınavı, A4 kopya kâğıdı (CUDA), geçmiş sınav (2026 finali).

## Kodları çalıştırma

Sitedeki her kod bloğu `site/code/` altındaki tam bir programa bağlıdır (blokta gösterilen kod programda satır satır
vardır; testler bunu kontrol eder). ▶ Çalıştır düğmesi programı **sayfayı görüntüleyen bilgisayarda** derleyip
çalıştırır: `site/tools/runner.py` (Python 3, bağımlılıksız) indirilip `python3 runner.py` ile başlatılır;
127.0.0.1:7457'yi dinler ve sadece sitenin kendi isteklerini kabul eder. C/C++ `g++`/`clang++` ile CPU'da, CUDA `nvcc`
ile GPU'da çalışır. ✎ Düzenle ile kaynak, derleyici bayrakları ve program argümanları değiştirilebilir.

## Geliştirme

Node 20 veya üstü gerekir; bağımlılık yok.

```sh
npm run dev     # site/ klasörünü http://localhost:8000 adresinde sunar
npm test        # site yapısı: iki dilde sayfalar, bağlantılar, çapalar, sınama soruları
npm run build   # yayınlanacak siteyi dist/ klasörüne yazar
npm run lint    # oxlint ile JS denetimi
npm run cheatsheet  # A4 kopya kâğıdı kartlarını scripts/cheatsheet/cards.mjs dosyasından yeniden yazar
```

## Yerleşim

| Yol | İçerik |
|---|---|
| `site/*.html` | Türkçe sayfalar |
| `site/en/*.html` | İngilizce sayfalar (aynı dosya adları) |
| `site/js/layout.js` | menü, başlık, sağdaki içindekiler, sınama soruları, kod renklendirme; site haritası (`NAV`) |
| `site/js/widgets.js` | etkileşimli araçlar (mapping, drill, coalesce, tiling) |
| `test/` | `node --test` testleri |
| `.github/workflows/pages.yml` | test, build ve GitHub Pages'e yayın |

## Yayın

İş akışı her push'ta test ve build yapar; yalnızca `main` dalından yayın yapar (**Settings → Pages → Source: GitHub
Actions**). Site `https://<owner>.github.io/parallel-computing/` adresinde yayınlanır.
