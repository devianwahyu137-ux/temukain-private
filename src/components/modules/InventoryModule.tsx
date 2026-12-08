'use client';

import React, { useMemo, useState } from 'react';
import { ClipboardCheck, Image as ImageIcon, Plus, Search, X } from 'lucide-react';
import { formatIDR } from '@/lib/domain/format';
import {
  addBatchInventory,
  adjustItemStatus,
  recordPhysicalStockCheck,
  updateItemDetails,
} from '@/lib/domain/inventory';
import { itemStatusLabel, LABELS } from '@/lib/domain/labels';
import type { InventoryItem, ItemKind, ItemStatus } from '@/lib/domain/types';
import { isBundleCandidate, PUBLIC_CATEGORY_MAP, toggleBundleEligible } from '@/lib/domain/v3';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, SectionTitle, Select } from '../ui';

const MAX_PHOTO_BYTES = 350 * 1024;

export function InventoryModule() {
  const { state, updateState, notify, can, viewMode } = useStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ItemStatus | 'ALL'>('ALL');
  const [prefixFilter, setPrefixFilter] = useState('ALL');
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [showOpname, setShowOpname] = useState(false);
  const [opnameChecked, setOpnameChecked] = useState<Record<string, boolean>>({});
  const [opnameNote, setOpnameNote] = useState('');
  const [editingSku, setEditingSku] = useState<string | null>(null);

  // Batch form state
  const [prefix, setPrefix] = useState('BR');
  const [name, setName] = useState('Batik reguler');
  const [kind, setKind] = useState<ItemKind>('kain');
  const [qty, setQty] = useState('1');
  const [hpp, setHpp] = useState('75000');
  const [price, setPrice] = useState('120000');
  const [minPrice, setMinPrice] = useState('120000');
  const [motif, setMotif] = useState('');

  // Detail edit state
  const [editForm, setEditForm] = useState({
    name: '',
    motif: '',
    color: '',
    material: '',
    dimensions: '',
    location: '',
    receivedDate: '',
    supplierId: '',
    note: '',
    photoDataUrl: '',
  });

  const canWrite = can('manage_inventory');
  const showHpp = can('view_hpp');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.inventory.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (prefixFilter !== 'ALL' && item.categoryPrefix !== prefixFilter) return false;
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.motif.toLowerCase().includes(q) ||
        (item.color ?? '').toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [state.inventory, query, statusFilter, prefixFilter]);

  const counts = useMemo(
    () => ({
      Ready: state.inventory.filter((i) => i.status === 'Ready').length,
      Reserved: state.inventory.filter((i) => i.status === 'Reserved').length,
      Sold: state.inventory.filter((i) => i.status === 'Sold').length,
      Defect: state.inventory.filter((i) => i.status === 'Defect').length,
    }),
    [state.inventory],
  );

  const openEditor = (item: InventoryItem) => {
    setEditingSku(item.sku);
    setEditForm({
      name: item.name,
      motif: item.motif,
      color: item.color ?? '',
      material: item.material ?? '',
      dimensions: item.dimensions,
      location: item.location,
      receivedDate: item.receivedDate,
      supplierId: item.supplierId,
      note: item.note,
      photoDataUrl: item.photoDataUrl ?? '',
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Format foto harus JPEG, PNG, atau WebP.', 'error');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      notify('Ukuran foto maksimal 350 KB agar penyimpanan tetap cepat.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditForm((prev) => ({ ...prev, photoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSku) return;
    const ok = updateState((prev) =>
      updateItemDetails(prev, editingSku, {
        name: editForm.name.trim() || prev.inventory.find((i) => i.sku === editingSku)!.name,
        motif: editForm.motif.trim(),
        color: editForm.color.trim(),
        material: editForm.material.trim(),
        dimensions: editForm.dimensions.trim(),
        location: editForm.location.trim(),
        receivedDate: editForm.receivedDate,
        supplierId: editForm.supplierId.trim(),
        note: editForm.note.trim(),
        photoDataUrl: editForm.photoDataUrl || undefined,
      }),
    );
    if (ok) {
      setEditingSku(null);
      notify(`Detail ${editingSku} disimpan (Modal Barang & histori tidak berubah).`, 'success');
    }
  };

  const handleBatchAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      addBatchInventory(prev, {
        prefix,
        name,
        kind,
        qty: Number.parseInt(qty, 10) || 1,
        hpp: Number.parseInt(hpp, 10) || 0,
        price: Number.parseInt(price, 10) || 0,
        minimumPrice: Number.parseInt(minPrice, 10) || 0,
        motif,
      }),
    );
    if (ok) {
      setShowBatchForm(false);
      notify('Batch barang baru berhasil ditambahkan.', 'success');
    }
  };

  const handleStatusChange = (sku: string, target: ItemStatus) => {
    const reason = window.prompt(`Alasan ubah status ${sku} menjadi ${itemStatusLabel(target)}:`);
    if (!reason) return;
    const ok = updateState((prev) => adjustItemStatus(prev, sku, target, reason));
    if (ok) notify(`Status ${sku} diubah ke ${itemStatusLabel(target)}.`, 'success');
  };

  const handleSaveOpname = () => {
    const verified = Object.keys(opnameChecked).filter((k) => opnameChecked[k]);
    const ok = updateState((prev) => recordPhysicalStockCheck(prev, verified, opnameNote));
    if (ok) {
      setShowOpname(false);
      setOpnameNote('');
      notify(`Pemeriksaan stok fisik (${verified.length} item) tercatat.`, 'success');
    }
  };

  const statusBadge = (s: ItemStatus) => {
    const label = itemStatusLabel(s);
    if (s === 'Ready') return <Badge variant="success">{label}</Badge>;
    if (s === 'Reserved') return <Badge variant="warning">{label}</Badge>;
    if (s === 'Defect') return <Badge variant="danger">{label}</Badge>;
    return <Badge variant="neutral">{label}</Badge>;
  };

  const editingItem = editingSku ? state.inventory.find((i) => i.sku === editingSku) : null;
  const editingMovements = editingSku
    ? state.movements.filter((m) => m.sku === editingSku).slice(0, 10)
    : [];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Stok Barang"
        subtitle={`Total ${state.inventory.length} ${LABELS.sku} • Tersedia ${counts.Ready} • Dipesan ${counts.Reserved} • Terjual ${counts.Sold} • Cacat ${counts.Defect}`}
        action={
          canWrite && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setShowOpname((v) => !v)}>
                <ClipboardCheck className="h-4 w-4" /> Cek Stok Fisik
              </Button>
              <Button size="sm" onClick={() => setShowBatchForm((v) => !v)}>
                <Plus className="h-4 w-4" /> Tambah Batch
              </Button>
            </div>
          )
        }
      />

      {showOpname && canWrite && (
        <Card className="border-[#293E35]">
          <h3 className="mb-2 font-serif text-lg text-[#293E35]">Pemeriksaan Stok Fisik (Opname)</h3>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Centang barang berstatus Tersedia/Dipesan yang fisiknya sudah diperiksa di rak/stand.
          </p>
          <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-[#D9CCB6] p-3 text-sm">
            {state.inventory
              .filter((i) => i.status === 'Ready' || i.status === 'Reserved')
              .map((i) => (
                <label key={i.sku} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(opnameChecked[i.sku])}
                    onChange={(e) =>
                      setOpnameChecked((p) => ({ ...p, [i.sku]: e.target.checked }))
                    }
                  />
                  <span>
                    <strong>{i.sku}</strong> — {i.name} ({itemStatusLabel(i.status)})
                  </span>
                </label>
              ))}
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Input
              label="Catatan Pemeriksaan"
              value={opnameNote}
              onChange={(e) => setOpnameNote(e.target.value)}
              placeholder="Mis. Opname pra-CFD lengkap"
            />
            <Button size="sm" onClick={handleSaveOpname}>
              Simpan Hasil Opname
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowOpname(false)}>
              Tutup
            </Button>
          </div>
        </Card>
      )}

      {showBatchForm && canWrite && (
        <Card>
          <h3 className="mb-3 font-serif text-lg text-[#293E35]">Tambah Batch Barang Baru</h3>
          <form onSubmit={handleBatchAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input label="Prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} required />
            <Input label="Nama Produk" value={name} onChange={(e) => setName(e.target.value)} required />
            <Select label="Jenis" value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
              <option value="kain">Kain</option>
              <option value="baju">Baju</option>
            </Select>
            <Input label="Jumlah" type="number" min={1} max={200} value={qty} onChange={(e) => setQty(e.target.value)} required />
            <Input label={`${LABELS.hpp} Satuan`} type="number" min={0} value={hpp} onChange={(e) => setHpp(e.target.value)} required />
            <Input label="Harga Display" type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} required />
            <Input label="Harga Minimum" type="number" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} required />
            <Input label="Motif (opsional)" value={motif} onChange={(e) => setMotif(e.target.value)} />
            <div className="flex gap-2 sm:col-span-4">
              <Button type="submit">Simpan Batch</Button>
              <Button type="button" variant="outline" onClick={() => setShowBatchForm(false)}>
                Batal
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Detail & Edit Drawer/Panel */}
      {editingItem && canWrite && (
        <Card className="border-[#B79A67]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif text-lg text-[#293E35]">
              Detail &amp; Edit {editingItem.sku} ({itemStatusLabel(editingItem.status)})
            </h3>
            <button
              type="button"
              aria-label="Tutup editor"
              onClick={() => setEditingSku(null)}
              className="rounded-lg p-2 hover:bg-[#EAE0CE]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={handleSaveDetails} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Nama Produk" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
            <Input label="Motif" value={editForm.motif} onChange={(e) => setEditForm({ ...editForm, motif: e.target.value })} placeholder="Kosong bila belum diperiksa" />
            <Input label="Warna" value={editForm.color} onChange={(e) => setEditForm({ ...editForm, color: e.target.value })} placeholder="Mis. Sogan, Indigo" />
            <Input label="Bahan" value={editForm.material} onChange={(e) => setEditForm({ ...editForm, material: e.target.value })} placeholder="Mis. Katun primis" />
            <Input label="Dimensi / Ukuran" value={editForm.dimensions} onChange={(e) => setEditForm({ ...editForm, dimensions: e.target.value })} />
            <Input label="Lokasi" value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} />
            <Input label="Tanggal Pembelian" type="date" value={editForm.receivedDate} onChange={(e) => setEditForm({ ...editForm, receivedDate: e.target.value })} />
            <Input label="Pemasok / Supplier" value={editForm.supplierId} onChange={(e) => setEditForm({ ...editForm, supplierId: e.target.value })} />
            <Input label="Catatan" value={editForm.note} onChange={(e) => setEditForm({ ...editForm, note: e.target.value })} />

            <div className="sm:col-span-3">
              <div className="mb-1 text-sm font-medium text-[#293E35]">
                Foto Asli Produk (Lokal, maks 350 KB, JPEG/PNG/WebP — tidak otomatis dipublikasikan)
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {editForm.photoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={editForm.photoDataUrl}
                    alt={`Foto ${editingItem.sku}`}
                    className="h-20 w-20 rounded-xl border border-[#D9CCB6] object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-[#D9CCB6] bg-[#F3EBDD] text-[11px] text-[#5C4E43]">
                    Belum ada foto
                  </div>
                )}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoUpload} className="text-xs" />
                {editForm.photoDataUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditForm({ ...editForm, photoDataUrl: '' })}
                  >
                    Hapus Foto
                  </Button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 sm:col-span-3">
              <Button type="submit">Simpan Detail</Button>
              {editingItem.status === 'Reserved' && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleStatusChange(editingItem.sku, 'Ready')}
                >
                  Lepas Reservasi → Tersedia
                </Button>
              )}
              {editingItem.status === 'Ready' && (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => handleStatusChange(editingItem.sku, 'Defect')}
                >
                  Tandai Cacat
                </Button>
              )}
              {editingItem.status === 'Defect' && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleStatusChange(editingItem.sku, 'Ready')}
                >
                  Pulihkan ke Tersedia
                </Button>
              )}
            </div>
          </form>

          {editingMovements.length > 0 && (
            <div className="mt-4 border-t border-[#D9CCB6] pt-3">
              <div className="mb-1.5 text-xs font-semibold text-[#5C4E43]">Riwayat Mutasi {editingItem.sku}</div>
              <ul className="space-y-1 text-xs text-[#5C4E43]">
                {editingMovements.map((m) => (
                  <li key={m.id}>
                    • {m.movementType}: {m.fromStatus ? itemStatusLabel(m.fromStatus) : 'Baru'} → {itemStatusLabel(m.toStatus)} ({m.reason})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#5C4E43]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode barang, nama, motif, atau warna..."
              className="min-h-[48px] w-full rounded-xl border border-[#D9CCB6] bg-white pr-3 pl-9 text-base"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as ItemStatus | 'ALL')}>
            <option value="ALL">Semua Status</option>
            <option value="Ready">Tersedia</option>
            <option value="Reserved">Dipesan</option>
            <option value="Sold">Terjual</option>
            <option value="Defect">Cacat</option>
          </Select>
          <Select value={prefixFilter} onChange={(e) => setPrefixFilter(e.target.value)}>
            <option value="ALL">Semua Kategori</option>
            {['BR', 'BP', 'BX', 'LG', 'H', 'K', 'BM', 'BE'].map((p) => (
              <option key={p} value={p}>{p} — {PUBLIC_CATEGORY_MAP[p]}</option>
            ))}
          </Select>
        </div>

        {/* Desktop Table */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#D9CCB6] text-xs uppercase text-[#5C4E43]">
              <tr>
                <th className="py-2 pr-3">{LABELS.sku}</th>
                <th className="py-2 pr-3">Produk</th>
                <th className="py-2 pr-3">Motif / Warna / Dimensi</th>
                {showHpp && <th className="py-2 pr-3 text-right">{LABELS.hpp}</th>}
                <th className="py-2 pr-3 text-right">Harga Jual</th>
                <th className="py-2 pr-3">Status</th>
                {canWrite && <th className="py-2 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE0CE]">
              {filtered.map((item) => (
                <tr key={item.sku}>
                  <td className="py-2.5 pr-3 font-bold text-[#293E35]">
                    {item.sku}
                    {item.bundleEligible && (
                      <span className="ml-1.5 rounded bg-[#E8F4ED] px-1.5 py-0.5 text-[10px] text-[#246A46]">
                        Bundle
                      </span>
                    )}
                    {item.categoryPrefix === 'BE' && (
                      <span className="ml-1.5 rounded bg-[#F1E7D5] px-1.5 py-0.5 text-[10px] text-[#A66A14]">
                        Hemat
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      {item.photoDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.photoDataUrl} alt={item.sku} className="h-9 w-9 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3EBDD] text-[#5C4E43]">
                          <ImageIcon className="h-4 w-4 opacity-50" />
                        </div>
                      )}
                      <div>
                        <div>{viewMode === 'sederhana' ? PUBLIC_CATEGORY_MAP[item.categoryPrefix] ?? item.name : item.name}</div>
                        <div className="text-xs text-[#5C4E43]">{item.location}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-[#5C4E43]">
                    {item.motif || 'Motif belum diisi'}
                    {item.color ? ` • ${item.color}` : ''}
                    {item.dimensions ? ` • ${item.dimensions}` : ''}
                  </td>
                  {showHpp && <td className="py-2.5 pr-3 text-right tabular-nums">{formatIDR(item.hpp)}</td>}
                  <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{formatIDR(item.price)}</td>
                  <td className="py-2.5 pr-3">{statusBadge(item.status)}</td>
                  {canWrite && (
                    <td className="py-2.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditor(item)}
                          className="rounded-lg border border-[#D9CCB6] px-2.5 py-1 text-xs hover:bg-[#EAE0CE]"
                        >
                          Detail / Edit
                        </button>
                        {isBundleCandidate(item) && (
                          <button
                            type="button"
                            onClick={() =>
                              updateState((p) => toggleBundleEligible(p, item.sku, !item.bundleEligible))
                            }
                            className={`rounded-lg border px-2 py-1 text-xs ${
                              item.bundleEligible
                                ? 'border-[#246A46] bg-[#E8F4ED] text-[#246A46]'
                                : 'border-[#D9CCB6] hover:bg-[#EAE0CE]'
                            }`}
                          >
                            {item.bundleEligible ? 'Bundle ✓' : '+ Bundle'}
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="mt-4 space-y-2.5 md:hidden">
          {filtered.map((item) => (
            <div key={item.sku} className="rounded-xl border border-[#D9CCB6] p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {item.photoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.photoDataUrl} alt={item.sku} className="h-12 w-12 rounded-xl object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F3EBDD] text-[10px] text-[#5C4E43]">
                      No Foto
                    </div>
                  )}
                  <div>
                    <div className="font-bold text-[#293E35]">{item.sku}</div>
                    <div className="text-xs text-[#5C4E43]">
                      {viewMode === 'sederhana' ? PUBLIC_CATEGORY_MAP[item.categoryPrefix] ?? item.name : item.name}
                    </div>
                  </div>
                </div>
                {statusBadge(item.status)}
              </div>
              <div className="mt-2 text-xs text-[#5C4E43]">
                {item.motif || 'Motif belum diisi'}
                {item.color ? ` • ${item.color}` : ''}
                {item.dimensions ? ` • ${item.dimensions}` : ''}
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span>Harga: <strong className="tabular-nums">{formatIDR(item.price)}</strong></span>
                {showHpp && <span>{LABELS.hpp}: <strong className="tabular-nums">{formatIDR(item.hpp)}</strong></span>}
              </div>
              {canWrite && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => openEditor(item)}>
                    Detail / Edit
                  </Button>
                  {isBundleCandidate(item) && (
                    <Button
                      size="sm"
                      variant={item.bundleEligible ? 'secondary' : 'outline'}
                      onClick={() =>
                        updateState((p) => toggleBundleEligible(p, item.sku, !item.bundleEligible))
                      }
                    >
                      {item.bundleEligible ? 'Bundle ✓' : '+ Bundle'}
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
