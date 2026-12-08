# e-Parcel — Web app pengurusan parcel kolej UPM

Versi web-app sebenar yang menggantikan prototaip asal (salinan prototaip ada dalam `_backup_prototaip/`, tidak di-commit).
Tiada panel demo, tiada data palsu: setiap akaun, parcel, notifikasi dan bayaran adalah rekod sebenar.

## Aliran ringkas

1. **Courier** log masuk dengan Gmail biasa, ambil gambar label → AI baca tracking & penerima → pilih saiz → *Daftar*. Pelajar dan MPK terus dimaklumkan.
   Label yang tak dapat dipadankan masuk bahagian **Tak dikenali**; pelajar boleh tuntut dengan nombor tracking.
2. **Staf MPK** log masuk dengan akaun Google UPM (`@upm.edu.my`), semak label → letak di rak → *Sahkan*. Pelajar terima **kod ambil 6 digit**.
3. **Pelajar** log masuk dengan akaun Google pelajar UPM (`@student.upm.edu.my`), pilih tarikh & masa ambil (pilihan), datang ke kaunter dan tunjuk kod.
4. **MPK** masukkan kod di *Kaunter* → pilih Tunai / QR / Pindahan bank → *Serah*. Transaksi masuk ke *Laporan* (CSV / PDF).

## Cara jalankan

### Mod pelayan (disyorkan, semua peranti kongsi data)

Perlukan Node.js 18 ke atas. Tiada pakej perlu dipasang.

```bash
cd "IlmuCode Hackathon"
node server.js            # buka http://localhost:3000
```

Pilihan: `PORT=8080 DATA_FILE=/path/eparcel.json node server.js`.
Data disimpan dalam `data/eparcel.json`. Buat salinan fail ini untuk backup.

### Google Sign-In

Login menggunakan Google Identity Services. Student hanya boleh guna `@student.upm.edu.my`, MPK `@upm.edu.my`,
dan courier Gmail biasa (`@gmail.com`). Student mendapat nombor matrik secara automatik daripada nama email
(huruf ditukar kepada uppercase); akaun baharu perlu lengkapkan profil sebelum mendaftar.

Dalam Google Cloud Console, tambah origin laman pada **Authorized JavaScript origins** untuk OAuth Client ID:
`http://localhost:3000` semasa pembangunan dan origin HTTPS laman sebenar selepas deployment. Kekalkan Client ID
yang sama dalam `auth-config.js`. Aliran butang Google ini tidak menggunakan **Authorized redirect URIs**.
Server mengesahkan token Google sebelum akaun dibuka.

Untuk diguna dari telefon, letak server di belakang **HTTPS** (contoh: Render, Railway, VPS + Caddy/Nginx,
atau `cloudflared tunnel`). Kamera dan passkey **wajib HTTPS** (kecuali `localhost`).

### Mod browser sahaja (GitHub Pages / buka fail terus)

Jika dibuka tanpa `server.js`, app guna storan browser (localStorage), tetapi login Google dan data yang dikongsi
antara peranti memerlukan mod pelayan di atas.
Kamera dan passkey memerlukan HTTPS: guna GitHub Pages, bukan `file://`.

## AI baca label (courier tidak perlu taip)

Courier hanya **ambil gambar label**. App kemudian:

1. Cari **barcode** dalam gambar untuk nombor tracking (paling tepat).
2. Hantar gambar kepada **AI vision** di pelayan untuk baca tracking, nama, no. matrik, telefon dan syarikat courier.
3. Jika AI tiada / gagal, guna **OCR dalam peranti** (Tesseract.js) dan pengurai teks label.
4. Padankan dengan pelajar berdaftar: no. matrik → no. telefon → nama penuh (mesti unik).

Jika penerima **tidak dapat dikenal pasti**, parcel tetap didaftarkan dengan status **"Pemilik tak dikenali"**
dan masuk ke bahagian **Tak dikenali** (menu MPK). MPK simpan di rak khas (cth. RAK X-01).
Pelajar boleh tekan **"Tak jumpa parcel anda?"**, masukkan **nombor tracking penuh**, semak gambar label dan tekan
**Ini parcel saya**. Tuntutan masuk ke *Semak parcel* untuk MPK sahkan dengan nama pada label dan kad matrik.

### Hidupkan AI

Tetapkan salah satu kunci API sebelum jalankan pelayan (kunci kekal di pelayan, tidak dihantar ke browser):

```bash
# Claude (Anthropic)
ANTHROPIC_API_KEY=sk-ant-...  node server.js
# atau Google Gemini (ada had percuma)
GEMINI_API_KEY=...            node server.js
```

Pilihan: `AI_MODEL` untuk tukar model (lalai: `claude-haiku-5-5` / `gemini-2.5-flash`).
Tanpa kunci, app guna OCR dalam peranti (perlukan internet untuk muat Tesseract.js, atau simpan fail dalam `vendor/`).
Mod browser sahaja (tanpa pelayan) sentiasa guna OCR dalam peranti.

## Bahasa

Tekan **EN / BM** di bahagian atas (atau Profil → Tetapan → Bahasa) untuk tukar antara Bahasa Melayu dan English.
Pilihan disimpan dalam browser. Semua teks, notifikasi, mesej ralat dan format tarikh ikut bahasa dipilih.
Terjemahan English ada dalam `i18n.js`.

## Akaun

- Semua peranan log masuk menggunakan **Google**. Student dan MPK perlu pilih peranan yang betul supaya domain email UPM disemak.
- Akaun baharu lengkapkan butiran profil selepas pengesahan Google. Nombor matrik pelajar dijana daripada bahagian sebelum `@` dan ditukar kepada huruf besar.
- MPK pertama dengan email UPM boleh menyediakan akaun admin; staf MPK seterusnya perlukan **kod jemputan** (Profil → Kod jemputan staf MPK).

## Passkey (semua peranti)

- Selepas daftar, app tawarkan *Aktifkan passkey*. Passkey juga boleh ditambah di **Profil → Passkey**.
  Satu akaun boleh ada banyak passkey, contohnya iPhone, telefon Android dan laptop.
- Passkey yang disimpan dalam iCloud Keychain, Google Password Manager atau Windows Hello disync ke
  peranti lain milik pengguna dalam ekosistem yang sama.
- Di komputer tanpa passkey, pilih *Guna telefon / peranti lain* dalam dialog passkey dan imbas QR.
- Pengesahan dibuat dengan tandatangan kriptografi (ES256 / RS256): di pelayan dalam mod pelayan,
  atau dalam browser dalam mod browser.
- Passkey terikat pada domain. Passkey yang dibuat di `localhost` tidak sah di domain sebenar.

## Pengimbas barcode

- **Android Chrome:** guna `BarcodeDetector` terbina dalam browser (laju, tanpa muat turun).
- **iPhone / browser lain:** guna ZXing. App cuba muatkan `vendor/zxing.min.js` dahulu, kemudian CDN.
  Simpan fail ZXing dalam `vendor/` (lihat `vendor/README.txt`) jika mahu ia berfungsi tanpa internet.
- Menyokong Code 128, Code 39/93, EAN, UPC, ITF, Codabar, QR, Data Matrix dan PDF417.
- Ada butang lampu suluh (jika telefon menyokong), autofokus berterusan, getaran dan bunyi bila berjaya.
- Alternatif: *Ambil gambar barcode* (imbas dari foto) atau taip nombor tracking secara manual.

## Fail

| Fail | Fungsi |
|---|---|
| `index.html` | Halaman utama |
| `styles.css` | Reka bentuk (mod cerah & gelap, mudah alih & desktop) |
| `core.js` | Peraturan data & pengesahan passkey (dikongsi browser dan pelayan) |
| `app.js` | Antara muka pengguna, pengimbas, storan |
| `i18n.js` | Pilihan bahasa Bahasa Melayu ⇄ English |
| `server.js` | Pelayan Node.js tanpa dependency (API, pengesahan Google, sesi, passkey, kemas kini langsung) |
| `auth-config.js` | Google Client ID untuk butang Google Sign-In |
| `manifest.webmanifest`, `icon.svg` | Boleh *Add to Home Screen* di telefon |
