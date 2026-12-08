# Kontrak `public-catalog.json` (Handoff ke Project `temu-kain-site`)

Dokumen ini mendefinisikan format JSON terversi yang diekspor dari menu **Website & Katalog** di aplikasi internal `kainops` untuk dikonsumsi oleh project website publik terpisah (`temu-kain-site`).

## Prinsip Keamanan & Allowlist

1. **Hanya field publik yang diizinkan**: ekspor dibangun secara eksplisit dari daftar allowlist (`buildPublicCatalogDocument`). Object database/state mentah tidak pernah diserialisasi langsung.
2. **Dilarang keras ada data internal/PII**: `hpp`, `minimumPrice`, `supplierId`, `note`, `photoDataUrl` (foto internal/raw), data pelanggan (`customers`), saldo/mutasi kas, token, atau path file lokal **tidak boleh** muncul di dokumen ini.
3. **Verifikasi tautan**: tautan/handle (`whatsappUrl`, `instagramHandle`, `facebookUrl`, `tiktokUrl`, `mapsUrl`, `websiteUrl`) bernilai `null` jika belum ditandai terverifikasi oleh owner atau format HTTPS/nomor tidak valid. Project publik wajib menyembunyikan tombol/tautan yang bernilai `null`.
4. **Agenda kedaluwarsa**: `upcomingEvent` otomatis menjadi `null` apabila waktu ekspor melewati `endAtIso`. Project publik tidak boleh mengklaim agenda lama sebagai acara mendatang.
5. **Kejujuran status stok**: hanya barang berstatus `Ready` yang diberi `availability: "Tersedia"` dan `bundleEligible: true` (jika memenuhi syarat bundle).

## Struktur Skema (`schemaVersion: 1`)

```json
{
  "schemaVersion": 1,
  "generatedAt": "ISO-8601 UTC timestamp",
  "availabilityNotice": "string",
  "publicProfile": {
    "name": "string",
    "tagline": "string",
    "salesTagline": "string",
    "address": "string",
    "whatsappUrl": "https://wa.me/62... | null",
    "instagramHandle": "@handle | null",
    "facebookUrl": "https://... | null",
    "tiktokUrl": "https://... | null",
    "mapsUrl": "https://... | null",
    "websiteUrl": "https://... | null"
  },
  "upcomingEvent": {
    "title": "string",
    "dateText": "string",
    "timeText": "string",
    "endAtIso": "ISO-8601 offset timestamp",
    "location": "string"
  } | null,
  "products": [
    {
      "publicId": "SKU publik",
      "name": "string",
      "category": "string (kategori publik, tanpa kode internal BR/BP/BX)",
      "motif": "string",
      "color": "string",
      "material": "string",
      "size": "string",
      "priceIdr": 120000,
      "availability": "Tersedia | Dipesan | Terjual | Cacat",
      "bundleEligible": true,
      "image": "https://... | null",
      "description": "string (opsional)"
    }
  ]
}
```

## QR Multilink

QR statis hanya boleh dibuat setelah `websiteVerified === true` dan `websiteUrl` menggunakan skema `https://` yang valid (`generateVerifiedMultilinkQrSvg`). Selama belum terverifikasi, aplikasi internal hanya menampilkan placeholder non-aktif.
