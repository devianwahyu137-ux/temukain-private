'use client';

import React, { useMemo, useState } from 'react';
import { Download, Globe, QrCode } from 'lucide-react';
import { formatIDR, jakartaDate } from '@/lib/domain/format';
import {
  buildPublicCatalogDocument,
  generateVerifiedMultilinkQrSvg,
} from '@/lib/domain/publicExport';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, SectionTitle } from '../ui';

export function WebsiteCatalogModule() {
  const { state, updateState, notify } = useStore();
  const pc = state.settings.publicConfig;

  const [form, setForm] = useState({
    waVerified: pc?.waVerified ?? false,
    instagramVerified: pc?.instagramVerified ?? true,
    facebookUrl: pc?.facebookUrl ?? '',
    facebookVerified: pc?.facebookVerified ?? false,
    tiktokUrl: pc?.tiktokUrl ?? '',
    tiktokVerified: pc?.tiktokVerified ?? false,
    mapsUrl: pc?.mapsUrl ?? '',
    mapsVerified: pc?.mapsVerified ?? false,
    websiteUrl: pc?.websiteUrl ?? '',
    websiteVerified: pc?.websiteVerified ?? false,
    cfdTitle: pc?.cfdTitle ?? 'Car Free Day Alun-Alun Wonosari',
    cfdDateText: pc?.cfdDateText ?? 'Minggu, 13 Desember 2026',
    cfdTimeText: pc?.cfdTimeText ?? '06.00 – 10.00 WIB',
    cfdEndAtIso: pc?.cfdEndAtIso ?? '2026-12-13T10:00:00+07:00',
    cfdLocation: pc?.cfdLocation ?? 'Alun-Alun Wonosari, Gunungkidul',
  });

  const [selectedSkus, setSelectedSkus] = useState<Record<string, boolean>>({});
  const [qrSvg, setQrSvg] = useState<string | null>(null);

  const readyItems = useMemo(
    () => state.inventory.filter((i) => i.status === 'Ready'),
    [state.inventory],
  );

  const selectedList = useMemo(
    () => Object.keys(selectedSkus).filter((k) => selectedSkus[k]),
    [selectedSkus],
  );

  const previewDoc = useMemo(
    () => buildPublicCatalogDocument(state, { selectedSkus: selectedList }),
    [state, selectedList],
  );

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        publicConfig: form,
      },
    }));
    if (ok) notify('Konfigurasi publik & status verifikasi tersimpan.', 'success');
  };

  const handleDownloadJson = () => {
    const json = JSON.stringify(previewDoc, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `public-catalog-${jakartaDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Ekspor public-catalog.json (${previewDoc.products.length} produk) berhasil.`, 'success');
  };

  const handleGenerateQr = async () => {
    try {
      const svg = await generateVerifiedMultilinkQrSvg(form.websiteUrl, form.websiteVerified);
      setQrSvg(svg);
      notify('QR SVG dibuat dari URL website terverifikasi.', 'success');
    } catch (err) {
      setQrSvg(null);
      notify(err instanceof Error ? err.message : 'Gagal membuat QR', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Website & Katalog Publik (Handoff)"
        subtitle="Konfigurasi tautan terverifikasi dan ekspor JSON allowlist untuk project multilink terpisah (tanpa HPP/PII/API internal)."
      />

      <form onSubmit={handleSaveConfig} className="space-y-4">
        <Card>
          <h3 className="mb-3 flex items-center gap-2 font-serif text-lg text-[#293E35]">
            <Globe className="h-5 w-5" /> Tautan Publik &amp; Status Verifikasi
          </h3>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Tautan kosong atau belum terverifikasi otomatis disembunyikan (`null`) pada ekspor publik.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D9CCB6] p-3 text-sm">
              <input type="checkbox" checked={form.waVerified} onChange={(e) => setForm({ ...form, waVerified: e.target.checked })} />
              <span>WhatsApp ({state.settings.waNumber || '08813858262'}) sudah terverifikasi</span>
            </label>
            <label className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D9CCB6] p-3 text-sm">
              <input type="checkbox" checked={form.instagramVerified} onChange={(e) => setForm({ ...form, instagramVerified: e.target.checked })} />
              <span>Instagram ({state.settings.instagramHandle || '@temukain_'}) terverifikasi</span>
            </label>

            <div className="space-y-1.5">
              <Input label="URL Facebook (HTTPS)" value={form.facebookUrl} onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })} placeholder="Kosong bila belum diverifikasi" />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.facebookVerified} onChange={(e) => setForm({ ...form, facebookVerified: e.target.checked })} />
                <span>Facebook Terverifikasi</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <Input label="URL TikTok (HTTPS)" value={form.tiktokUrl} onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })} placeholder="Kosong bila belum diverifikasi" />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.tiktokVerified} onChange={(e) => setForm({ ...form, tiktokVerified: e.target.checked })} />
                <span>TikTok Terverifikasi</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <Input label="URL Google Maps Workshop (HTTPS)" value={form.mapsUrl} onChange={(e) => setForm({ ...form, mapsUrl: e.target.value })} placeholder="Kosong bila pin belum diverifikasi" />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.mapsVerified} onChange={(e) => setForm({ ...form, mapsVerified: e.target.checked })} />
                <span>Maps Terverifikasi</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <Input label="URL Website Multilink Produksi (HTTPS)" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} placeholder="https://..." />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.websiteVerified} onChange={(e) => setForm({ ...form, websiteVerified: e.target.checked })} />
                <span>URL Produksi Terverifikasi (syarat QR)</span>
              </label>
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="mb-3 font-serif text-lg text-[#293E35]">Agenda CFD Publik</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Judul Acara" value={form.cfdTitle} onChange={(e) => setForm({ ...form, cfdTitle: e.target.value })} />
            <Input label="Tanggal Tampil" value={form.cfdDateText} onChange={(e) => setForm({ ...form, cfdDateText: e.target.value })} />
            <Input label="Jam Tampil" value={form.cfdTimeText} onChange={(e) => setForm({ ...form, cfdTimeText: e.target.value })} />
            <Input label="Lokasi" value={form.cfdLocation} onChange={(e) => setForm({ ...form, cfdLocation: e.target.value })} />
            <Input label="Batas Akhir ISO (WIB)" value={form.cfdEndAtIso} onChange={(e) => setForm({ ...form, cfdEndAtIso: e.target.value })} />
          </div>
          <div className="mt-4 flex justify-end">
            <Button type="submit">Simpan Konfigurasi Publik</Button>
          </div>
        </Card>
      </form>

      {/* Pilih SKU Publik & Preview */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg text-[#293E35]">Pilih Barang Katalog Publik ({selectedList.length} dipilih)</h3>
            <p className="text-xs text-[#5C4E43]">Hanya barang Tersedia yang dapat dipilih; tanpa HPP, harga minimum, pemasok, atau data pelanggan.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const all: Record<string, boolean> = {};
                readyItems.forEach((i) => {
                  all[i.sku] = true;
                });
                setSelectedSkus(all);
              }}
            >
              Pilih Semua Tersedia ({readyItems.length})
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSelectedSkus({})}>
              Kosongkan
            </Button>
            <Button size="sm" onClick={handleDownloadJson}>
              <Download className="h-4 w-4" /> Unduh public-catalog.json
            </Button>
          </div>
        </div>

        <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-xl border border-[#D9CCB6] p-3 text-xs">
          {readyItems.map((item) => (
            <label key={item.sku} className="flex items-center gap-1.5 rounded-lg border border-[#EAE0CE] px-2 py-1">
              <input
                type="checkbox"
                checked={Boolean(selectedSkus[item.sku])}
                onChange={(e) =>
                  setSelectedSkus((p) => ({ ...p, [item.sku]: e.target.checked }))
                }
              />
              <span>{item.sku} ({formatIDR(item.price)})</span>
            </label>
          ))}
        </div>

        <div className="mt-4 rounded-xl bg-[#F3EBDD] p-3 text-xs">
          <div className="mb-1 font-semibold text-[#293E35]">
            Pratinjau JSON (`schemaVersion: {previewDoc.schemaVersion}`, produk: {previewDoc.products.length})
          </div>
          <div className="text-[#5C4E43]">
            WA Publik: <Badge>{previewDoc.publicProfile.whatsappUrl ? 'Aktif' : 'Disembunyikan'}</Badge> •
            Event CFD: <Badge>{previewDoc.upcomingEvent ? previewDoc.upcomingEvent.title : 'Kedaluwarsa / Kosong'}</Badge>
          </div>
        </div>
      </Card>

      {/* QR Multilink Gate */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-serif text-lg text-[#293E35]">
              <QrCode className="h-5 w-5" /> QR Multilink Publik
            </h3>
            <p className="text-xs text-[#5C4E43]">
              Hanya dibuat bila URL Website Produksi HTTPS sudah diisi dan dicentang terverifikasi.
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={handleGenerateQr}>
            Buat QR Terverifikasi
          </Button>
        </div>

        {qrSvg ? (
          <div className="mt-4 flex flex-col items-center gap-2">
            <div
              className="rounded-2xl border border-[#D9CCB6] bg-[#F3EBDD] p-3"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <div className="text-xs text-[#5C4E43]">Target: {form.websiteUrl}</div>
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-dashed border-[#B79A67] bg-[#F3EBDD]/50 p-4 text-center text-xs text-[#5C4E43]">
            Placeholder QR: Menunggu URL produksi terverifikasi (tidak membuat QR palsu).
          </div>
        )}
      </Card>
    </div>
  );
}
