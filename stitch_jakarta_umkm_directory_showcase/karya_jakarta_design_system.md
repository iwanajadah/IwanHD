---
name: "Karya Jakarta"
description: "Sistem desain editorial hangat untuk direktori dan profil UMKM Jakarta, terinspirasi dari estetika arsip modern Kenangan Global."
---

## Overview

Karya Jakarta adalah platform kurasi dan direktori UMKM di DKI Jakarta yang menampilkan lokasi, wilayah administratif, profil usaha, serta daftar layanan dan harga secara transparan. Mengadopsi pendekatan **Warm Editorial Archival** dari referensi Kenangan Global, antarmuka ini memadukan latar kertas krem hangat (*parchment*), tipografi serif berkarakter tinggi untuk judul, teks sans-serif yang bersih untuk keterbacaan katalog, serta label koordinat dan metadata monospasi yang presisi.

Target audiensnya adalah warga Jakarta, wisatawan, serta mitra bisnis yang ingin menemukan dan memesan layanan UMKM lokal secara cepat tanpa kesan direktori yang padat atau generik.

## Colors

Palet warna menggunakan tema terang (*light mode*) dengan dasar krem hangat untuk menghadirkan nuansa editorial yang tenang, dipadukan dengan tinta espresso gelap sebagai warna utama dan aksen merah marun (*burgundy*) untuk penekanan tipografi serta penanda wilayah.

- **Primary (`#211A15`):** Tinta espresso pekat untuk tombol utama, judul serif tegak, dan teks utama.
- **Secondary (`#842133`):** Merah marun editorial untuk judul miring (*italic*), titik penanda peta wilayah, dan status aktif.
- **Tertiary (`#7B5815`):** Emas hangat (*ochre*) untuk aksen pendukung, rating, dan elemen ilustrasi peta.
- **Surface (`#F7F2E7`):** Kertas krem hangat sebagai kanvas utama, bertingkat ke `#F2ECE0` dan `#ECE5D8` untuk kartu serta panel filter.

```yaml
colors:
  accent: "#842133"
  gold: "#C89D54"
  success: "#2E6F40"
  warning: "#A66315"
  error: "#BA1A1A"
  light:
    primary: "#211A15"
    on-primary: "#FFFFFF"
    primary-container: "#EDE0D7"
    on-primary-container: "#211A15"
    secondary: "#842133"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDADB"
    on-secondary-container: "#65071F"
    tertiary: "#7B5815"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFEED9"
    on-tertiary-container: "#422C00"
    background: "#F7F2E7"
    on-background: "#211A15"
    surface: "#F7F2E7"
    surface-dim: "#E3DCCD"
    surface-bright: "#FCF9F2"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2ECE0"
    surface-container: "#ECE5D8"
    surface-container-high: "#E5DEC9"
    surface-container-highest: "#DDD5C1"
    on-surface: "#211A15"
    on-surface-variant: "#5A5049"
    outline: "#8B7F77"
    outline-variant: "#D4C9BC"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
```

## Typography

Sistem tipografi memadukan tiga keluarga font dari Google Fonts: **Cormorant Garamond** untuk judul editorial berkarakter tinggi (tegak maupun *italic* miring), **PT Sans** untuk teks isi, navigasi, dan deskripsi layanan yang mudah dipindai, serta **Spline Sans Mono** untuk label koordinat wilayah, kode pos, dan metrik ringkas.

```yaml
typography:
  display-xl:
    fontFamily: "Cormorant Garamond"
    fontSize: 72px
    fontWeight: 500
    lineHeight: 76px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 38px
    letterSpacing: -0.5px
  display-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 52px
    fontWeight: 500
    lineHeight: 58px
    letterSpacing: -0.8px
  display-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 30px
    fontWeight: 500
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.4px
  headline-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Cormorant Garamond"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Cormorant Garamond"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "PT Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "PT Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "PT Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "PT Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.6px
  label-md:
    fontFamily: "PT Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 1.2px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 15px
    letterSpacing: 1.4px
```

## Layout & Spacing

Menggunakan **Fixed-Max-Width Grid** (`1240px`) pada desktop dengan 12 kolom dan gutter `24px`, serta ruang kosong (*whitespace*) yang lega di sekeliling bagian hero dan katalog. Jarak antar-bagian vertikal mengikuti kelipatan `8px`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 32px
```

## Elevation & Depth

Hierarki visual dibangun melalui **Tonal Layers & Low-Contrast Hairline Borders**, bukan bayangan berat. Kanvas dasar `#F7F2E7` dipisahkan dari kartu atau bar navigasi menggunakan garis tepi tipis `outline-variant` (`1px`) dan pergeseran nada krem lembut (`surface-container-lowest` untuk kartu yang disorot dan `surface-container-low` untuk panel filter).

## Shapes

Bahasa bentuk memadukan **tombol dan lencana berbentuk pil (`full`)** yang terinspirasi langsung dari header dan CTA Kenangan Global, dengan **kartu beradius lembut (`lg: 16px`, `xl: 24px`)** agar tetap terasa modern dan ramah.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transisi berlangsung cepat dan tenang, menghormati `prefers-reduced-motion`. Perubahan status hover pada tombol pil dan kartu UMKM menggunakan kurva `ease-out` selama `150ms` tanpa pergeseran tata letak.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Nada suara:** Hangat, informatif, dan bangga akan karya lokal Jakarta—ringkas tanpa jargon berlebihan.
- **Kapitalisasi:** *Sentence case* untuk judul deskriptif dan teks isi; *uppercase* dengan spasi huruf lebar (`tracking`) khusus untuk label koordinat monospasi (contoh: `JKT-SEL · KEBAYORAN BARU`) dan label tombol CTA utama.
- **Terminologi:** Gunakan istilah konsisten: "Wilayah" untuk pembagian administratif (Jakarta Pusat, Selatan, Barat, Timur, Utara), "Sektor" untuk kategori usaha (Kuliner, Fesyen, Kerajinan, Jasa), dan "Layanan & Harga" untuk daftar penawaran.
- **Format angka & harga:** Gunakan format Rupiah Indonesia standar dengan pemisah titik (`Rp45.000`, `Rp150.000`) dan `tabular-nums` agar daftar harga sejajar rapi.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
