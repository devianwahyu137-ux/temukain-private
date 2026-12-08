'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Image as ImageIcon, Printer, Search, Share2, ShoppingCart, Trash2 } from 'lucide-react';
import { formatIDR, uid } from '@/lib/domain/format';
import { downloadOrSharePdf, exportSaleReceiptPdfBuffer } from '@/lib/domain/pdf';
import { checkoutPOS, processSaleReturnOrVoid } from '@/lib/domain/pos';
import type { AccountCode, Channel, PaymentMethod, Sale } from '@/lib/domain/types';
import { isBundleCandidate, PUBLIC_CATEGORY_MAP, V3_BUNDLE } from '@/lib/domain/v3';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, SectionTitle, Select } from '../ui';

interface CartRow {
  sku: string;
  discount: number;
  issueVoucher: boolean;
}

type PosStep = 'select' | 'pay' | 'done';

export function PosModule() {
  const { state, dataMode, updateState, notify, can, supportsMultiDevice } = useStore();
  const [step, setStep] = useState<PosStep>('select');
  const [query, setQuery] = useState('');
  const [prefixFilter, setPrefixFilter] = useState('ALL');
  const [cart, setCart] = useState<CartRow[]>([]);
  const [channel, setChannel] = useState<Channel>('CFD');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [exactCash, setExactCash] = useState(false);
  const [cashTendered, setCashTendered] = useState<string>('');
  const [qrisRef, setQrisRef] = useState('');
  const [qrisVerified, setQrisVerified] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => uid('pos'));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<Sale | null>(null);
  const [applyBundle, setApplyBundle] = useState(false);
  const [returningSale, setReturningSale] = useState<Sale | null>(null);
  const [returnSelected, setReturnSelected] = useState<Record<string, 'layak_jual' | 'cacat'>>({});
  const [returnReason, setReturnReason] = useState('');
  const [returnAccount, setReturnAccount] = useState<AccountCode>('KAS_FISIK');

  const activeCfdSession = state.cfdSessions.find((s) => s.status === 'Open') ?? null;

  const readyItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.inventory.filter((item) => {
      if (item.status !== 'Ready') return false;
      if (prefixFilter !== 'ALL' && item.categoryPrefix !== prefixFilter) return false;
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.motif.toLowerCase().includes(q) ||
        (item.color ?? '').toLowerCase().includes(q) ||
        item.dimensions.toLowerCase().includes(q)
      );
    });
  }, [state.inventory, query, prefixFilter]);

  const cartDetails = useMemo(() => {
    return cart
      .map((row) => {
        const item = state.inventory.find((i) => i.sku === row.sku);
        if (!item) return null;
        return { ...row, item, netPrice: item.price - row.discount };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, state.inventory]);

  const bundleEligibleInCart = useMemo(
    () =>
      cartDetails.filter(
        (r) => r.item.bundleEligible && isBundleCandidate(r.item) && r.item.price === 120000,
      ),
    [cartDetails],
  );

  const bundlePairs = useMemo<Array<[string, string]>>(() => {
    if (!applyBundle || bundleEligibleInCart.length < 2) return [];
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i + 1 < bundleEligibleInCart.length; i += 2) {
      pairs.push([bundleEligibleInCart[i].sku, bundleEligibleInCart[i + 1].sku]);
    }
    return pairs;
  }, [applyBundle, bundleEligibleInCart]);

  const bundledSkuSet = useMemo(() => new Set(bundlePairs.flat()), [bundlePairs]);
  const totalAmount = cartDetails.reduce(
    (s, r) => s + (bundledSkuSet.has(r.sku) ? V3_BUNDLE.lineNet : r.netPrice),
    0,
  );

  const addToCart = (sku: string) => {
    if (cart.some((c) => c.sku === sku)) {
      notify(`Kode barang ${sku} sudah ada di keranjang.`, 'info');
      return;
    }
    setCart((prev) => [...prev, { sku, discount: 0, issueVoucher: false }]);
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (cart.length === 0) {
      notify('Pilih minimal 1 barang untuk diselesaikan.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const tenderedNum =
        paymentMethod === 'Tunai' && !exactCash && cashTendered.trim() !== ''
          ? Number.parseInt(cashTendered, 10)
          : null;

      let createdSale: Sale | null = null;
      const ok = updateState((prev) => {
        const next = checkoutPOS(prev, {
          idempotencyKey,
          items: bundlePairs.length > 0 ? cart.map((c) => ({ ...c, discount: 0, issueVoucher: false })) : cart,
          bundlePairs,
          channel,
          cfdSessionId: channel === 'CFD' ? activeCfdSession?.id : undefined,
          paymentMethod,
          customerName,
          cashTendered: tenderedNum,
          exactCash: paymentMethod === 'Tunai' ? exactCash : false,
          qrisRef,
          qrisVerified,
        });
        createdSale = next.sales[0] ?? null;
        return next;
      });

      if (ok && createdSale) {
        setLastReceipt(createdSale);
        setCart([]);
        setApplyBundle(false);
        setExactCash(false);
        setCashTendered('');
        setQrisRef('');
        setQrisVerified(false);
        setCustomerName('');
        setIdempotencyKey(uid('pos'));
        setStep('done');
        notify('Transaksi berhasil disimpan.', 'success');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openReturnPanel = (sale: Sale) => {
    const returnedSet = new Set(sale.returnedSkus ?? []);
    const initial: Record<string, 'layak_jual' | 'cacat'> = {};
    for (const line of sale.lines) {
      if (!returnedSet.has(line.sku)) {
        initial[line.sku] = 'layak_jual';
      }
    }
    setReturningSale(sale);
    setReturnSelected(initial);
    setReturnReason('');
    setReturnAccount(
      sale.paymentMethod === 'Tunai'
        ? 'KAS_FISIK'
        : sale.paymentMethod === 'QRIS'
          ? 'QRIS_CLEARING'
          : 'BANK',
    );
  };

  const handleConfirmReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningSale) return;
    const lines = Object.entries(returnSelected).map(([sku, condition]) => ({
      sku,
      condition,
    }));
    const ok = updateState((prev) =>
      processSaleReturnOrVoid(prev, {
        saleId: returningSale.id,
        idempotencyKey: uid('ret'),
        reason: returnReason,
        actor: prev.role,
        accountCode: returnAccount,
        lines,
      }),
    );
    if (ok) {
      setReturningSale(null);
      notify('Retur / pembatalan tercatat di riwayat & buku kas.', 'success');
    }
  };

  const prefixes = ['ALL', 'BR', 'BP', 'BX', 'LG', 'H', 'K', 'BM', 'BE'];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Kasir / Penjualan"
        subtitle={
          supportsMultiDevice
            ? 'Alur 3 langkah: Pilih Barang → Periksa & Bayar → Selesai.'
            : 'Mode 1 Perangkat Resmi • Alur: Pilih Barang → Periksa & Bayar → Selesai.'
        }
      />

      {/* 3-Step Indicator */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['select', '1. Pilih Barang'],
            ['pay', `2. Bayar (${cart.length})`],
            ['done', '3. Selesai'],
          ] as const
        ).map(([s, label]) => (
          <button
            key={s}
            type="button"
            disabled={s === 'pay' && cart.length === 0}
            onClick={() => setStep(s)}
            className={`min-h-[48px] rounded-xl border px-2 text-sm font-semibold transition-colors ${
              step === s
                ? 'border-[#293E35] bg-[#293E35] text-[#F3EBDD]'
                : 'border-[#D9CCB6] bg-white text-[#293E35] disabled:opacity-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* STEP 1: Pilih Barang */}
      {step === 'select' && (
        <div className="space-y-4">
          <Card>
            <div className="relative">
              <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#5C4E43]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kode (BR-001), motif, nama, warna, atau ukuran..."
                className="min-h-[48px] w-full rounded-xl border border-[#D9CCB6] bg-white pr-3 pl-9 text-base focus:border-[#293E35] focus:outline-none"
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {prefixes.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPrefixFilter(p)}
                  className={`min-h-[40px] rounded-full px-3 text-xs font-semibold transition-colors ${
                    prefixFilter === p
                      ? 'bg-[#293E35] text-white'
                      : 'bg-[#EAE0CE] text-[#293E35] hover:bg-[#D9CCB6]'
                  }`}
                >
                  {p === 'ALL' ? 'Semua' : p}
                </button>
              ))}
            </div>

            <div className="mt-4 grid max-h-[460px] grid-cols-1 gap-2.5 overflow-y-auto sm:grid-cols-2">
              {readyItems.length === 0 ? (
                <p className="col-span-full py-6 text-center text-sm text-[#5C4E43]">
                  Tidak ada barang Tersedia yang cocok.
                </p>
              ) : (
                readyItems.map((item) => {
                  const inCart = cart.some((c) => c.sku === item.sku);
                  return (
                    <button
                      key={item.sku}
                      type="button"
                      disabled={inCart}
                      onClick={() => addToCart(item.sku)}
                      className={`flex min-h-[72px] items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                        inCart
                          ? 'border-[#293E35] bg-[#E8F4ED] opacity-80'
                          : 'border-[#D9CCB6] bg-white hover:border-[#293E35] hover:bg-[#F3EBDD]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {item.photoDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.photoDataUrl} alt={item.sku} className="h-11 w-11 rounded-lg object-cover" />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#F3EBDD] text-[#5C4E43]">
                            <ImageIcon className="h-4 w-4 opacity-50" />
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-[#293E35]">
                            {item.sku}{' '}
                            {item.bundleEligible && (
                              <span className="rounded bg-[#E8F4ED] px-1.5 py-0.5 text-[10px] text-[#246A46]">
                                Bisa Dipaketkan
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#5C4E43]">
                            {PUBLIC_CATEGORY_MAP[item.categoryPrefix] ?? item.name}
                            {item.motif ? ` • ${item.motif}` : ''}
                            {item.color ? ` • ${item.color}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold tabular-nums">{formatIDR(item.price)}</div>
                        <div className="text-[11px] text-[#5C4E43]">
                          {inCart ? 'Di keranjang' : '+ Tambah'}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </Card>

          {cart.length > 0 && (
            <div className="sticky bottom-16 z-10 lg:bottom-4">
              <Button size="lg" className="w-full shadow-lg" onClick={() => setStep('pay')}>
                <ShoppingCart className="h-5 w-5" />
                Lanjut Periksa &amp; Bayar ({cart.length} barang) • {formatIDR(totalAmount)}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Periksa & Pembayaran */}
      {step === 'pay' && (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-serif text-lg text-[#293E35]">
              <ShoppingCart className="h-5 w-5" /> Periksa Keranjang ({cart.length})
            </h3>
            <Button size="sm" variant="outline" onClick={() => setStep('select')}>
              + Tambah Barang
            </Button>
          </div>

          <div className="space-y-3">
            {cartDetails.map(({ sku, item, discount, issueVoucher, netPrice }) => {
              const isBundled = bundledSkuSet.has(sku);
              const displayNet = isBundled ? V3_BUNDLE.lineNet : netPrice;
              const canVoucher = !isBundled && bundlePairs.length === 0 && item.kind === 'kain' && discount === 0;
              return (
                <div
                  key={sku}
                  className="rounded-xl border border-[#D9CCB6] bg-[#F3EBDD]/60 p-3 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#293E35]">{sku}</span> — {item.name}
                      <div className="text-xs text-[#5C4E43]">
                        Harga normal {formatIDR(item.price)}
                        {isBundled ? ' • Paket Bundle (-Rp5.000)' : ` • Min ${formatIDR(item.minimumPrice)}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Hapus ${sku}`}
                      onClick={() => setCart((p) => p.filter((x) => x.sku !== sku))}
                      className="p-2 text-[#B43C2F]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-2 items-center gap-2">
                    <label className="text-xs">
                      Potongan Manual
                      <input
                        type="number"
                        inputMode="numeric"
                        disabled={isBundled}
                        min={0}
                        max={state.settings.maxDiscountPerItem}
                        step={500}
                        value={isBundled ? V3_BUNDLE.lineDiscount : discount}
                        onChange={(e) => {
                          const val = Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0);
                          setCart((p) =>
                            p.map((x) =>
                              x.sku === sku
                                ? {
                                    ...x,
                                    discount: val,
                                    issueVoucher: val > 0 ? false : x.issueVoucher,
                                  }
                                : x,
                            ),
                          );
                        }}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D9CCB6] bg-white px-2.5 text-base tabular-nums disabled:opacity-60"
                      />
                    </label>
                    <div className="text-right">
                      <div className="text-xs text-[#5C4E43]">Harga Neto</div>
                      <div className="text-base font-bold tabular-nums">{formatIDR(displayNet)}</div>
                    </div>
                  </div>

                  {item.kind === 'kain' && (
                    <label className="mt-2 flex items-center gap-2 text-xs text-[#293E35]">
                      <input
                        type="checkbox"
                        disabled={!canVoucher}
                        checked={issueVoucher && canVoucher}
                        onChange={(e) =>
                          setCart((p) =>
                            p.map((x) =>
                              x.sku === sku ? { ...x, issueVoucher: e.target.checked } : x,
                            ),
                          )
                        }
                      />
                      <span>
                        {canVoucher
                          ? 'Terbitkan 1 voucher jahit Rp5.000'
                          : 'Promo/diskon aktif — tidak menerbitkan voucher'}
                      </span>
                    </label>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleCheckout} className="mt-4 space-y-3 border-t border-[#D9CCB6] pt-4">
            {bundleEligibleInCart.length >= 2 && (
              <label className="flex items-center justify-between rounded-xl border border-[#246A46]/40 bg-[#E8F4ED] p-3 text-sm font-medium text-[#246A46]">
                <span>
                  <input
                    type="checkbox"
                    checked={applyBundle}
                    onChange={(e) => setApplyBundle(e.target.checked)}
                    className="mr-2"
                  />
                  Aktifkan Promo Bundle V3 (2 Kain = Rp230.000)
                </span>
                {bundlePairs.length > 0 && <strong>{bundlePairs.length} pasang</strong>}
              </label>
            )}

            <div className="flex items-center justify-between text-base font-bold">
              <span>Total Tagihan</span>
              <span className="text-2xl text-[#293E35] tabular-nums">{formatIDR(totalAmount)}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label={activeCfdSession && channel === 'CFD' ? 'Channel (Terhubung Sesi CFD Aktif)' : 'Channel Penjualan'}
                value={channel}
                onChange={(e) => setChannel(e.target.value as Channel)}
              >
                <option value="CFD">CFD</option>
                <option value="Workshop">Workshop</option>
                <option value="WA">Online / WA / IG</option>
              </Select>
              <Select
                label="Metode Pembayaran"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                <option value="Tunai">Tunai</option>
                <option value="QRIS">QRIS</option>
                <option value="Transfer">Transfer Bank</option>
              </Select>
            </div>

            {paymentMethod === 'Tunai' && (
              <div className="space-y-2 rounded-xl border border-[#D9CCB6] bg-[#F3EBDD] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium">Pembayaran Tunai</span>
                  <Button
                    type="button"
                    size="sm"
                    variant={exactCash ? 'primary' : 'outline'}
                    onClick={() => {
                      setExactCash((v) => !v);
                      setCashTendered(String(totalAmount));
                    }}
                  >
                    {exactCash ? '✓ Uang Pas Dipilih' : `Pilih Uang Pas (${formatIDR(totalAmount)})`}
                  </Button>
                </div>
                {!exactCash && (
                  <Input
                    label="Nominal Uang Diterima (IDR)"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    required
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    placeholder="Ketik nominal uang diterima..."
                    hint={
                      cashTendered && Number.parseInt(cashTendered, 10) >= totalAmount
                        ? `Kembalian: ${formatIDR(Number.parseInt(cashTendered, 10) - totalAmount)}`
                        : cashTendered
                          ? 'Uang diterima masih kurang dari total tagihan.'
                          : undefined
                    }
                  />
                )}
              </div>
            )}

            {(paymentMethod === 'QRIS' || paymentMethod === 'Transfer') && (
              <div className="space-y-2 rounded-xl border border-[#D9CCB6] bg-[#F3EBDD] p-3">
                <Input
                  label={paymentMethod === 'QRIS' ? 'Nomor Referensi / RRN QRIS' : 'Referensi / Catatan Mutasi Transfer'}
                  required
                  value={qrisRef}
                  onChange={(e) => setQrisRef(e.target.value)}
                  placeholder="Contoh: RRN-123456"
                />
                <label className="flex items-center gap-2 text-xs text-[#293E35]">
                  <input
                    type="checkbox"
                    checked={qrisVerified}
                    onChange={(e) => setQrisVerified(e.target.checked)}
                  />
                  <span>
                    Dana sudah dikonfirmasi masuk di aplikasi merchant/mutasi (verifikasi manual, tidak otomatis)
                  </span>
                </label>
              </div>
            )}

            <Input
              label="Nama Pembeli (opsional)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Kosongkan jika anonim"
            />

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting || cart.length === 0}>
              {isSubmitting ? 'Menyimpan...' : `Simpan Penjualan • ${formatIDR(totalAmount)}`}
            </Button>
          </form>
        </Card>
      )}

      {/* STEP 3: Selesai & Nota */}
      {step === 'done' && lastReceipt && (
        <Card className="border-[#293E35]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-6 w-6 text-[#246A46]" />
              <div>
                <h3 className="font-serif text-xl text-[#293E35]">Nota {lastReceipt.receiptNo}</h3>
                <div className="text-xs text-[#5C4E43]">
                  {lastReceipt.paymentMethod === 'Tunai' ? (
                    <Badge variant="success">Berhasil • Lunas Tunai</Badge>
                  ) : lastReceipt.qrisVerified ? (
                    <Badge variant="success">Berhasil • Terverifikasi</Badge>
                  ) : (
                    <Badge variant="warning">Menunggu Verifikasi Merchant</Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const { filename, buffer } = exportSaleReceiptPdfBuffer(state, lastReceipt, dataMode);
                  await downloadOrSharePdf(filename, buffer, false);
                }}
              >
                <Download className="h-4 w-4" /> PDF (A6)
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const { filename, buffer } = exportSaleReceiptPdfBuffer(state, lastReceipt, dataMode);
                  await downloadOrSharePdf(filename, buffer, true);
                }}
              >
                <Share2 className="h-4 w-4" /> Bagikan
              </Button>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Cetak
              </Button>
              <Button size="sm" onClick={() => setStep('select')}>
                Transaksi Baru
              </Button>
            </div>
          </div>

          <div className="mt-4 space-y-1.5 rounded-xl bg-[#F3EBDD] p-3 text-sm">
            <div>Channel: {lastReceipt.channel} • Metode: {lastReceipt.paymentMethod}</div>
            {lastReceipt.customerName && <div>Pembeli: {lastReceipt.customerName}</div>}
            <div className="border-t border-[#D9CCB6] pt-2">
              {lastReceipt.lines.map((l) => (
                <div key={l.sku} className="flex justify-between">
                  <span>{l.sku} — {l.name}</span>
                  <span className="font-semibold tabular-nums">{formatIDR(l.netPrice)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-[#D9CCB6] pt-2 font-bold text-[#293E35]">
              <span>Total</span>
              <span className="tabular-nums">{formatIDR(lastReceipt.total)}</span>
            </div>
            {lastReceipt.cashChange !== null && (
              <div className="flex justify-between text-xs text-[#5C4E43]">
                <span>Kembalian</span>
                <span className="tabular-nums">{formatIDR(lastReceipt.cashChange)}</span>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Panel Retur / Void */}
      {returningSale && can('pos_void') && (
        <Card className="border-[#B43C2F]">
          <h3 className="mb-2 font-serif text-lg text-[#B43C2F]">
            Retur / Void Transaksi {returningSale.receiptNo}
          </h3>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Nilai refund dihitung dari harga neto historis transaksi. Barang Cacat tidak akan dijual ulang otomatis.
          </p>
          <form onSubmit={handleConfirmReturn} className="space-y-3">
            <div className="space-y-2">
              {returningSale.lines
                .filter((l) => !(returningSale.returnedSkus ?? []).includes(l.sku))
                .map((l) => {
                  const checked = l.sku in returnSelected;
                  return (
                    <div
                      key={l.sku}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9CCB6] p-2.5 text-sm"
                    >
                      <label className="flex items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setReturnSelected((p) => ({ ...p, [l.sku]: 'layak_jual' }));
                            } else {
                              setReturnSelected((p) => {
                                const next = { ...p };
                                delete next[l.sku];
                                return next;
                              });
                            }
                          }}
                        />
                        <span>
                          {l.sku} — {l.name} ({formatIDR(l.netPrice)})
                        </span>
                      </label>
                      {checked && (
                        <select
                          value={returnSelected[l.sku]}
                          onChange={(e) =>
                            setReturnSelected((p) => ({
                              ...p,
                              [l.sku]: e.target.value as 'layak_jual' | 'cacat',
                            }))
                          }
                          className="min-h-[38px] rounded-lg border border-[#D9CCB6] bg-white px-2 text-xs"
                        >
                          <option value="layak_jual">Layak Jual (→ Tersedia)</option>
                          <option value="cacat">Cacat (→ Cacat)</option>
                        </select>
                      )}
                    </div>
                  );
                })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Akun Pengembalian Dana"
                value={returnAccount}
                onChange={(e) => setReturnAccount(e.target.value as AccountCode)}
              >
                <option value="KAS_FISIK">Kas Fisik</option>
                <option value="QRIS_CLEARING">QRIS Belum Cair</option>
                <option value="BANK">Rekening Bank</option>
              </Select>
              <Input
                label="Alasan Retur / Void"
                required
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Mis. Salah motif / cacat jahit"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="danger">
                Konfirmasi Retur / Void
              </Button>
              <Button type="button" variant="outline" onClick={() => setReturningSale(null)}>
                Batal
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Riwayat Penjualan */}
      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">Riwayat Penjualan ({state.sales.length})</h3>
        {state.sales.length === 0 ? (
          <p className="text-sm text-[#5C4E43]">Belum ada transaksi penjualan.</p>
        ) : (
          <div className="space-y-2">
            {state.sales.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9CCB6] p-3 text-sm"
              >
                <div>
                  <div className="font-semibold">
                    {s.receiptNo}{' '}
                    <Badge
                      variant={
                        s.status === 'Voided'
                          ? 'danger'
                          : s.status === 'PartialRefund'
                            ? 'warning'
                            : 'success'
                      }
                    >
                      {s.status === 'Voided'
                        ? 'Dibatalkan'
                        : s.status === 'PartialRefund'
                          ? 'Retur Sebagian'
                          : 'Berhasil'}
                    </Badge>
                  </div>
                  <div className="text-xs text-[#5C4E43]">
                    {s.lines.map((l) => l.sku).join(', ')} • {s.paymentMethod} {s.qrisRef ? `(${s.qrisRef})` : ''}
                    {s.refundedAmount ? ` • Refund ${formatIDR(s.refundedAmount)}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold tabular-nums">{formatIDR(s.total)}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setLastReceipt(s);
                      setStep('done');
                    }}
                  >
                    Lihat Nota
                  </Button>
                  {s.status !== 'Voided' && can('pos_void') && (
                    <Button size="sm" variant="danger" onClick={() => openReturnPanel(s)}>
                      Retur / Void
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
