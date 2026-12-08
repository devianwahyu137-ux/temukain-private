# Temu Kain — Website Publik (Link-in-Bio)

Website statis publik *mobile-first* untuk **Temu Kain** (Wonosari, Gunungkidul). Sepenuhnya terpisah dari aplikasi internal KainOps.

## Konfigurasi
Edit [config.js](./config.js) untuk mengisi:
- `contacts.instagramDmUrl`: Kontak utama hingga WhatsApp Business siap.
- `contacts.whatsappUrl`: Tautan `https://wa.me/...` (otomatis tersembunyi selama kosong).
- `links.*`: Katalog produk, Google Maps workshop terverifikasi, Instagram, Facebook, TikTok (otomatis tersembunyi jika kosong).
- `cfdEvent`: Jadwal & informasi acara Car Free Day terdekat.

## Deploy ke Cloudflare Pages (Gratis)
1. Hubungkan repositori atau unggah folder `temu-kain-site/` ke Cloudflare Pages.
2. **Build command**: *(kosongkan)*
3. **Build output directory**: `temu-kain-site` (atau `.` jika folder ini dijadikan root).

## Generate QR Code (SVG & PNG)
Setelah mendapatkan URL produksi Cloudflare Pages yang terverifikasi, jalankan dari dalam folder `temu-kain-site/`:
```bash
node scripts/generate-qr.cjs https://<url-produksi-terverifikasi>
```
Hasil akan tersimpan di `assets/qr-temukain.svg` dan `assets/qr-temukain.png` dengan warna Deep Forest (`#293E35`) di atas Natural Cotton (`#F3EBDD`).
