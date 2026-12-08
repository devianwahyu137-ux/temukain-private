# Keputusan Kebijakan Pencatatan yang Belum Ditetapkan

Dokumen ini mencatat keputusan operasional yang masih menunggu konfirmasi Owner/Ibu:

1. **Cakupan Pembukuan (`accountingScope`)**:
   - Default saat ini: `temu_kain` (lini retail kain & paket Temu Kain).
   - Opsi `gabungan_opsional` disediakan untuk data baru bila workshop Ibu digabung, namun histori lama tidak dipindahkan otomatis dan tidak ada pembagian laba otomatis.
2. **Data Awal Belum Terkonfirmasi (`null`)**:
   - Kas awal tunai (`openingCash`) & kas awal bank (`openingBank`).
   - Tarif jahit Hem, Blus, Tunik, Gamis, Furing, estimasi biaya produksi, biaya awal non-recoverable, serta kuota mingguan.
   - Plafon & cadangan sourcing, serta ukuran stand CFD.
   - Penjualan kain di Kasir / POS tetap berjalan normal walaupun field jahit masih `null`.
3. **Nilai Perencanaan (Bukan Biaya Nyata)**:
   - DP 50%, kemasan Rp2.000/unit, anggaran CFD rutin Rp130.000 (termasuk sewa stand Rp45.000), properti launching Rp145.000, dan masa berlaku voucher 30 hari adalah preset perencanaan; tidak otomatis dicatat sebagai beban di Buku Kas.
