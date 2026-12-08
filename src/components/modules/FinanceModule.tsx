'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import {
  closeCashSession,
  computeDashboardMetrics,
  ledgerToCsv,
  recordExpense,
  recordInternalTransfer,
  recordOwnerCapitalOrDrawing,
  settleQris,
} from '@/lib/domain/finance';
import { formatIDR, jakartaDate } from '@/lib/domain/format';
import { LABELS } from '@/lib/domain/labels';
import type { AccountCode, Channel, ExpenseCategory } from '@/lib/domain/types';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, MetricCard, SectionTitle, Select } from '../ui';

export function FinanceModule() {
  const { state, updateState, notify, setActiveModule } = useStore();
  const m = computeDashboardMetrics(state);

  // Expense form
  const [category, setCategory] = useState<ExpenseCategory>('CFD');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [accountCode, setAccountCode] = useState<AccountCode>('KAS_FISIK');
  const [channel, setChannel] = useState<Channel>('CFD');

  // Transfer form
  const [trFrom, setTrFrom] = useState<AccountCode>('KAS_FISIK');
  const [trTo, setTrTo] = useState<AccountCode>('BANK');
  const [trAmount, setTrAmount] = useState('');
  const [trNote, setTrNote] = useState('');

  // Capital / Drawing
  const [capType, setCapType] = useState<'owner_capital' | 'owner_drawing'>('owner_capital');
  const [capAccount, setCapAccount] = useState<AccountCode>('KAS_FISIK');
  const [capAmount, setCapAmount] = useState('');
  const [capNote, setCapNote] = useState('');

  // QRIS settlement
  const [qrisGross, setQrisGross] = useState('');
  const [qrisMdr, setQrisMdr] = useState('0');
  const [qrisNote, setQrisNote] = useState('');

  // Cash closing
  const [actualCash, setActualCash] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  const handleExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      recordExpense(prev, {
        category,
        description: desc,
        amount: Number.parseInt(amount || '0', 10) || 0,
        accountCode,
        channel,
      }),
    );
    if (ok) {
      setDesc('');
      setAmount('');
      notify('Pengeluaran tercatat di riwayat keuangan.', 'success');
    }
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      recordInternalTransfer(
        prev,
        trFrom,
        trTo,
        Number.parseInt(trAmount || '0', 10) || 0,
        trNote,
      ),
    );
    if (ok) {
      setTrAmount('');
      setTrNote('');
      notify('Pemindahan uang antar akun tercatat (bukan omzet/beban).', 'success');
    }
  };

  const handleCapital = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      recordOwnerCapitalOrDrawing(
        prev,
        capType,
        capAccount,
        Number.parseInt(capAmount || '0', 10) || 0,
        capNote,
      ),
    );
    if (ok) {
      setCapAmount('');
      setCapNote('');
      notify('Mutasi modal pemilik tercatat.', 'success');
    }
  };

  const handleQrisSettle = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      settleQris(prev, {
        grossAmount: Number.parseInt(qrisGross || '0', 10) || 0,
        mdrFee: Number.parseInt(qrisMdr || '0', 10) || 0,
        note: qrisNote,
      }),
    );
    if (ok) {
      setQrisGross('');
      setQrisMdr('0');
      setQrisNote('');
      notify('Pencairan QRIS ke Bank & biaya MDR tercatat.', 'success');
    }
  };

  const handleCloseCash = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      closeCashSession(prev, {
        actualCash: Number.parseInt(actualCash || '0', 10) || 0,
        notes: closingNotes,
        actor: prev.role,
      }),
    );
    if (ok) {
      setActualCash('');
      setClosingNotes('');
      notify('Tutup Kas berhasil dicatat.', 'success');
    }
  };

  const downloadCsv = () => {
    const csv = ledgerToCsv(state.ledger);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `temukain-keuangan-${jakartaDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title={LABELS.ledger}
        subtitle="Pencatatan manajerial sederhana: kas, bank, QRIS belum cair, uang muka pelanggan, dan tutup kas."
        action={
          <Button size="sm" variant="outline" onClick={downloadCsv}>
            <Download className="h-4 w-4" /> Ekspor CSV
          </Button>
        }
      />

      {m.cashBalance === null && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#B79A67] bg-[#F1E7D5] p-3.5 text-sm">
          <span>
            <strong>Kas awal tunai belum diisi:</strong> Saldo Uang Tunai belum dapat dihitung sampai kas awal dikonfirmasi.
          </span>
          <Button size="sm" variant="outline" onClick={() => setActiveModule('settings')}>
            Isi Kas Awal
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          tone="primary"
          label="Uang Tunai"
          value={formatIDR(m.cashBalance, 'Belum diketahui')}
          hint="Kas awal + kas masuk - keluar"
        />
        <MetricCard label="Uang di Bank" value={formatIDR(m.bankBalance)} />
        <MetricCard label={LABELS.qrisClearing} value={formatIDR(m.qrisClearingBalance)} hint="Menunggu cair ke bank" />
        <MetricCard
          tone="accent"
          label="Uang Muka Pelanggan"
          value={formatIDR(m.depositLiability)}
          hint="Kewajiban (bukan kas tambahan / omzet)"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <h3 className="mb-3 font-serif text-lg text-[#293E35]">Catat Pengeluaran</h3>
          <form onSubmit={handleExpense} className="space-y-2.5">
            <Select label="Kategori" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              <option value="CFD">CFD (Sewa/Stand)</option>
              <option value="Survei">Survei Sourcing</option>
              <option value="Operasional">Operasional</option>
              <option value="Kemasan">Kemasan</option>
              <option value="Pembayaran Fee">Fee QRIS / Bank</option>
              <option value="Lainnya">Lainnya</option>
            </Select>
            <Input label="Keterangan" value={desc} onChange={(e) => setDesc(e.target.value)} required placeholder="Mis. Sewa lapak CFD" />
            <Input label="Nominal (IDR)" type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
            <div className="grid grid-cols-2 gap-2">
              <Select label="Akun" value={accountCode} onChange={(e) => setAccountCode(e.target.value as AccountCode)}>
                <option value="KAS_FISIK">Uang Tunai</option>
                <option value="BANK">Bank</option>
              </Select>
              <Select label="Channel" value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
                <option value="CFD">CFD</option>
                <option value="Workshop">Workshop</option>
                <option value="WA">Online / WA</option>
              </Select>
            </div>
            <Button type="submit" className="w-full">Simpan Pengeluaran</Button>
          </form>
        </Card>

        <Card>
          <h3 className="mb-3 font-serif text-lg text-[#293E35]">Pindahkan Uang</h3>
          <form onSubmit={handleTransfer} className="space-y-2.5">
            <Select label="Dari Akun" value={trFrom} onChange={(e) => setTrFrom(e.target.value as AccountCode)}>
              <option value="KAS_FISIK">Uang Tunai</option>
              <option value="BANK">Bank</option>
            </Select>
            <Select label="Ke Akun" value={trTo} onChange={(e) => setTrTo(e.target.value as AccountCode)}>
              <option value="BANK">Bank</option>
              <option value="KAS_FISIK">Uang Tunai</option>
            </Select>
            <Input label="Nominal (IDR)" type="number" inputMode="numeric" min={1} value={trAmount} onChange={(e) => setTrAmount(e.target.value)} required />
            <Input label="Catatan" value={trNote} onChange={(e) => setTrNote(e.target.value)} placeholder="Mis. Setor tunai ke bank" />
            <Button type="submit" variant="secondary" className="w-full">Pindahkan Uang</Button>
          </form>
        </Card>

        <Card>
          <h3 className="mb-3 font-serif text-lg text-[#293E35]">Tambah Modal / Ambil Uang Pemilik</h3>
          <form onSubmit={handleCapital} className="space-y-2.5">
            <Select label="Jenis" value={capType} onChange={(e) => setCapType(e.target.value as 'owner_capital' | 'owner_drawing')}>
              <option value="owner_capital">Tambah Modal Pemilik</option>
              <option value="owner_drawing">Ambil Uang Pemilik (Prive)</option>
            </Select>
            <Select label="Akun" value={capAccount} onChange={(e) => setCapAccount(e.target.value as AccountCode)}>
              <option value="KAS_FISIK">Uang Tunai</option>
              <option value="BANK">Bank</option>
            </Select>
            <Input label="Nominal (IDR)" type="number" inputMode="numeric" min={1} value={capAmount} onChange={(e) => setCapAmount(e.target.value)} required />
            <Input label="Catatan" value={capNote} onChange={(e) => setCapNote(e.target.value)} />
            <Button type="submit" variant="outline" className="w-full">Simpan Mutasi Modal</Button>
          </form>
        </Card>
      </div>

      {/* Pencairan QRIS & Tutup Kas */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-1 font-serif text-lg text-[#293E35]">Cairkan QRIS ke Bank</h3>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Mencatat dana QRIS yang cair ke Bank beserta biaya MDR aktual (bukan penjualan baru).
          </p>
          <form onSubmit={handleQrisSettle} className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Input label="Nominal Gross QRIS" type="number" inputMode="numeric" min={1} value={qrisGross} onChange={(e) => setQrisGross(e.target.value)} required />
            <Input label="Biaya MDR Aktual" type="number" inputMode="numeric" min={0} value={qrisMdr} onChange={(e) => setQrisMdr(e.target.value)} required />
            <Input label="Catatan Settlement" value={qrisNote} onChange={(e) => setQrisNote(e.target.value)} placeholder="Batch tgl..." />
            <div className="sm:col-span-3">
              <Button type="submit" variant="secondary">Catat Pencairan QRIS</Button>
            </div>
          </form>
        </Card>

        <Card>
          <h3 className="mb-1 font-serif text-lg text-[#293E35]">Tutup Kas Harian / Sesi</h3>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Saldo ekspektasi saat ini: <strong>{formatIDR(m.cashBalance, 'Kas awal belum diisi')}</strong>
          </p>
          <form onSubmit={handleCloseCash} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Input label="Uang Fisik Aktual (IDR)" type="number" inputMode="numeric" min={0} value={actualCash} onChange={(e) => setActualCash(e.target.value)} required />
            <Input label="Catatan / Alasan Selisih" value={closingNotes} onChange={(e) => setClosingNotes(e.target.value)} placeholder="Cocok / alasan selisih" />
            <div className="sm:col-span-2">
              <Button type="submit" disabled={m.cashBalance === null}>
                Simpan Tutup Kas
              </Button>
            </div>
          </form>
          {state.cashClosings.length > 0 && (
            <div className="mt-3 space-y-1 border-t border-[#D9CCB6] pt-2 text-xs text-[#5C4E43]">
              {state.cashClosings.slice(0, 5).map((c) => (
                <div key={c.id} className="flex justify-between">
                  <span>{c.closingDate} ({c.notes})</span>
                  <span>
                    Aktual {formatIDR(c.actualCash)} • Selisih{' '}
                    <strong className={c.variance === 0 ? 'text-[#246A46]' : 'text-[#B43C2F]'}>
                      {formatIDR(c.variance)}
                    </strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">{LABELS.ledger} ({state.ledger.length})</h3>
        {state.ledger.length === 0 ? (
          <p className="text-sm text-[#5C4E43]">Belum ada entri riwayat keuangan.</p>
        ) : (
          <div className="space-y-2">
            {state.ledger.slice(0, 30).map((e) => (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9CCB6] p-3 text-sm">
                <div>
                  <div className="font-semibold">{e.description}</div>
                  <div className="text-xs text-[#5C4E43]">
                    {e.accountCode} • {e.entryType} • {e.channel} • {new Date(e.occurredAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}
                  </div>
                </div>
                <Badge variant={e.direction === 'in' ? 'success' : 'danger'}>
                  {e.direction === 'in' ? '+' : '-'}{formatIDR(e.amount)}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
