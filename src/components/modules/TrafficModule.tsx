'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import {
  addCfdObservation,
  cfdSessionToCsv,
  closeCfdSession,
  computeCfdKpis,
  computeCfdSessionSummary,
  openCfdSession,
  recordTrafficDelta,
} from '@/lib/domain/cfd';
import { formatIDR } from '@/lib/domain/format';
import type { NonBuyerReason, TrafficEvent } from '@/lib/domain/types';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, MetricCard, SectionTitle, Select } from '../ui';

export function TrafficModule() {
  const { state, updateState, notify, can } = useStore();
  const [location, setLocation] = useState('Alun-Alun Wonosari');
  const [sessionDate, setSessionDate] = useState('2026-12-13');
  const [prepTime, setPrepTime] = useState('05:30');
  const [samplingStartTime, setSamplingStartTime] = useState('06:00');
  const [samplingEndTime, setSamplingEndTime] = useState('10:00');
  const [isSamplingMode, setIsSamplingMode] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [samplingNote, setSamplingNote] = useState('');

  const [reason, setReason] = useState<NonBuyerReason>('harga');
  const [requestedMotif, setRequestedMotif] = useState('');
  const [requestedColor, setRequestedColor] = useState('');
  const [requestedSize, setRequestedSize] = useState('');
  const [obsNote, setObsNote] = useState('');

  const activeSession = state.cfdSessions.find((s) => s.status === 'Open') ?? null;
  const kpis = activeSession ? computeCfdKpis(activeSession) : null;
  const activeSummary = activeSession ? computeCfdSessionSummary(state, activeSession) : null;
  const showProfit = can('view_hpp');

  const handleOpen = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      openCfdSession(prev, {
        location,
        sessionDate,
        prepTime,
        samplingStartTime,
        samplingEndTime,
        isSamplingMode,
        isLaunching,
        samplingNote,
      }),
    );
    if (ok) notify('Sesi Pantau CFD dibuka.', 'success');
  };

  const tapMetric = (metric: TrafficEvent['metric'], delta: 1 | -1) => {
    if (!activeSession) return;
    updateState((prev) => recordTrafficDelta(prev, activeSession.id, metric, delta));
  };

  const handleObservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    const ok = updateState((prev) =>
      addCfdObservation(prev, activeSession.id, reason, requestedMotif, obsNote, {
        requestedColor,
        requestedSize,
      }),
    );
    if (ok) {
      setRequestedMotif('');
      setRequestedColor('');
      setRequestedSize('');
      setObsNote('');
      notify('Catatan pengamatan disimpan.', 'success');
    }
  };

  const downloadSessionCsv = (sessionId: string) => {
    const sess = state.cfdSessions.find((s) => s.id === sessionId);
    if (!sess) return;
    const sum = computeCfdSessionSummary(state, sess);
    const csv = cfdSessionToCsv(sess, sum);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `temukain-cfd-${sess.sessionDate}-${sess.id.slice(-4)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const counters: Array<{
    metric: TrafficEvent['metric'];
    label: string;
    value: number;
    hint: string;
  }> = activeSession
    ? [
        { metric: 'pass', label: 'Lewat Stand', value: activeSession.passCount, hint: 'Traffic lewat' },
        { metric: 'stop', label: 'Mampir / Melihat', value: activeSession.stopCount, hint: 'Berhenti di display' },
        { metric: 'ask', label: 'Bertanya / Konsultasi', value: activeSession.askCount, hint: 'Tanya motif/harga/jahit' },
        { metric: 'unique_buyer', label: 'Pembeli Unik (Manual)', value: activeSession.uniqueBuyerCount, hint: 'Terpisah dari tx POS' },
      ]
    : [];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Pantau CFD & Evaluasi Sesi"
        subtitle="Counter satu tangan (+1/−1), interval sampling, tautan POS per sesi, dan catatan pengunjung."
      />

      {!activeSession ? (
        <Card>
          <h3 className="mb-1 font-serif text-lg text-[#293E35]">Buka Sesi CFD</h3>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Agenda launching rencana: Minggu 13 Des 2026 06.00–10.00 WIB (jam persiapan terpisah). Sesi hanya dibuka manual saat acara berlangsung.
          </p>
          <form onSubmit={handleOpen} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Lokasi CFD" value={location} onChange={(e) => setLocation(e.target.value)} required />
            <Input label="Tanggal Sesi" type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} required />
            <Input label="Jam Persiapan (opsional)" value={prepTime} onChange={(e) => setPrepTime(e.target.value)} placeholder="05:30" />
            <Input label="Jam Mulai Acara / Sampling" value={samplingStartTime} onChange={(e) => setSamplingStartTime(e.target.value)} placeholder="06:00" />
            <Input label="Jam Akhir Acara / Sampling" value={samplingEndTime} onChange={(e) => setSamplingEndTime(e.target.value)} placeholder="10:00" />
            <Input label="Catatan Cakupan (opsional)" value={samplingNote} onChange={(e) => setSamplingNote(e.target.value)} placeholder="Mis. Sampel 30 menit" />
            <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={isSamplingMode} onChange={(e) => setIsSamplingMode(e.target.checked)} />
                <span>Mode Sampling Interval</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={isLaunching} onChange={(e) => setIsLaunching(e.target.checked)} />
                <span>Sesi Launching (anggaran properti {formatIDR(state.settings.cfdLaunchingPropCost)})</span>
              </label>
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" size="lg" className="w-full sm:w-auto">
                Mulai Sesi CFD
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <>
          <Card className="border-[#293E35]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-xl text-[#293E35]">{activeSession.location}</h3>
                  <Badge variant="success">Aktif • {activeSession.sessionDate}</Badge>
                  {activeSession.isSamplingMode && <Badge variant="warning">Mode Sampling</Badge>}
                </div>
                <p className="text-xs text-[#5C4E43]">
                  Persiapan: {activeSession.prepTime || '-'} • Interval: {activeSession.samplingStartTime || '-'}–{activeSession.samplingEndTime || '-'} WIB
                  {activeSession.samplingNote ? ` • ${activeSession.samplingNote}` : ''}
                </p>
              </div>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  if (window.confirm('Tutup sesi Pantau CFD ini?')) {
                    updateState((prev) => closeCfdSession(prev, activeSession.id));
                  }
                }}
              >
                Tutup Sesi
              </Button>
            </div>

            {kpis && kpis.warnings.length > 0 && (
              <div className="mt-3 rounded-xl border border-[#A66A14]/40 bg-[#FDF4E3] p-3 text-xs text-[#A66A14]">
                {kpis.warnings.map((w) => (
                  <div key={w}>⚠ {w}</div>
                ))}
              </div>
            )}

            {/* Big One-Handed Touch Counters */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {counters.map((c) => (
                <div
                  key={c.metric}
                  className="flex items-center justify-between rounded-2xl border border-[#D9CCB6] bg-[#F3EBDD] p-3.5"
                >
                  <div>
                    <div className="font-semibold text-[#293E35]">{c.label}</div>
                    <div className="text-xs text-[#5C4E43]">{c.hint}</div>
                    <div className="mt-1 text-3xl font-bold tabular-nums text-[#293E35]">
                      {c.value}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Kurangi ${c.label}`}
                      onClick={() => tapMetric(c.metric, -1)}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D9CCB6] bg-white text-xl font-bold text-[#293E35] active:scale-95"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label={`Tambah ${c.label}`}
                      onClick={() => tapMetric(c.metric, 1)}
                      className="flex h-14 w-16 items-center justify-center rounded-xl bg-[#293E35] text-2xl font-bold text-white shadow-sm active:scale-95"
                    >
                      +1
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* KPIs & Session-Linked POS */}
          {kpis && activeSummary && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <MetricCard
                label="Rasio Mampir"
                value={kpis.stopRatePct !== null ? `${kpis.stopRatePct}%` : 'N/A'}
                hint={`Target ${state.settings.cfdTargetStopRatePct}%`}
              />
              <MetricCard
                label="Konversi Pembeli"
                value={kpis.conversionPct !== null ? `${kpis.conversionPct}%` : 'N/A'}
                hint={`Target ${state.settings.cfdTargetConversionPct}%`}
              />
              <MetricCard
                label="Transaksi POS Sesi Ini"
                value={`${activeSummary.posTxCount} tx (${activeSummary.posItemsSold} brg)`}
                hint={`Omzet ${formatIDR(activeSummary.posRevenue)}`}
              />
              <MetricCard
                tone="primary"
                label={showProfit ? 'Laba Kotor Sesi Ini' : 'Omzet Sesi Ini'}
                value={formatIDR(showProfit ? activeSummary.posGrossProfit : activeSummary.posRevenue)}
                hint={`Biaya aktual ${formatIDR(activeSummary.actualCfdExpenses)} • Anggaran ${formatIDR(activeSummary.plannedBudget)}`}
              />
            </div>
          )}

          {/* Non-buyer observation */}
          <Card>
            <h3 className="mb-3 font-serif text-lg text-[#293E35]">Catat Alasan Tidak Membeli &amp; Permintaan</h3>
            <form onSubmit={handleObservation} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select label="Alasan" value={reason} onChange={(e) => setReason(e.target.value as NonBuyerReason)}>
                <option value="harga">Harga</option>
                <option value="motif">Motif tidak cocok</option>
                <option value="ukuran">Ukuran</option>
                <option value="kualitas">Kualitas</option>
                <option value="belum_butuh">Belum butuh</option>
                <option value="lain">Lainnya</option>
              </Select>
              <Input label="Motif Diminta" value={requestedMotif} onChange={(e) => setRequestedMotif(e.target.value)} placeholder="Parang / Lurik" />
              <Input label="Warna Diminta" value={requestedColor} onChange={(e) => setRequestedColor(e.target.value)} placeholder="Sogan / Hitam" />
              <Input label="Ukuran Diminta" value={requestedSize} onChange={(e) => setRequestedSize(e.target.value)} placeholder="XL / 2.5m" />
              <Input label="Catatan Singkat" value={obsNote} onChange={(e) => setObsNote(e.target.value)} className="sm:col-span-2" />
              <div className="sm:col-span-3">
                <Button type="submit">Simpan Catatan</Button>
              </div>
            </form>
            {activeSession.observations.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-[#5C4E43]">
                {activeSession.observations.slice(0, 10).map((o) => (
                  <li key={o.id}>
                    • <strong>{o.reason}</strong>
                    {o.requestedMotif ? ` • Motif: ${o.requestedMotif}` : ''}
                    {o.requestedColor ? ` • Warna: ${o.requestedColor}` : ''}
                    {o.requestedSize ? ` • Ukuran: ${o.requestedSize}` : ''}
                    {o.note ? ` — ${o.note}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      {/* Riwayat Sesi CFD */}
      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">Riwayat Sesi CFD ({state.cfdSessions.length})</h3>
        {state.cfdSessions.length === 0 ? (
          <p className="text-sm text-[#5C4E43]">Belum ada sesi CFD tercatat.</p>
        ) : (
          <div className="space-y-2">
            {state.cfdSessions.map((sess) => {
              const sum = computeCfdSessionSummary(state, sess);
              const k = computeCfdKpis(sess);
              return (
                <div key={sess.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9CCB6] p-3 text-sm">
                  <div>
                    <div className="font-semibold">
                      {sess.location} ({sess.sessionDate}) <Badge variant={sess.status === 'Open' ? 'success' : 'neutral'}>{sess.status}</Badge>
                    </div>
                    <div className="text-xs text-[#5C4E43]">
                      Lewat {sess.passCount} • Mampir {sess.stopCount} ({k.stopRatePct !== null ? `${k.stopRatePct}%` : 'N/A'}) • POS {sum.posTxCount} tx ({formatIDR(sum.posRevenue)})
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => downloadSessionCsv(sess.id)}>
                    <Download className="h-4 w-4" /> Ekspor CSV
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
