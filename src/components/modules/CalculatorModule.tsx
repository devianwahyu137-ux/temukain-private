'use client';

import React, { useState } from 'react';
import {
  calculateMaxSupplierPrice,
  calculateUnitEconomics,
  V3_CALCULATOR_PRESETS,
} from '@/lib/domain/calculator';
import { formatIDR } from '@/lib/domain/format';
import { useStore } from '@/lib/store';
import { Card, Input, MetricCard, SectionTitle, Select } from '../ui';

export function CalculatorModule() {
  const { state } = useStore();
  const [selectedPreset, setSelectedPreset] = useState('BR');
  const [netPrice, setNetPrice] = useState('120000');
  const [hpp, setHpp] = useState('75000');
  const [shippingPerUnit, setShippingPerUnit] = useState('0');
  const [varCost, setVarCost] = useState(String(state.settings.packagingCost));
  const [fixedCost, setFixedCost] = useState(String(state.settings.cfdRoutineFixedCost));
  const [targetMargin, setTargetMargin] = useState('30');

  const handlePresetChange = (group: string) => {
    setSelectedPreset(group);
    const preset = V3_CALCULATOR_PRESETS.find((p) => p.group === group);
    if (preset) {
      setNetPrice(String(preset.sellingPrice));
      setHpp(String(preset.baseHpp));
    }
  };

  const p = Number.parseInt(netPrice || '0', 10) || 0;
  const h = Number.parseInt(hpp || '0', 10) || 0;
  const ship = Number.parseInt(shippingPerUnit || '0', 10) || 0;
  const v = Number.parseInt(varCost || '0', 10) || 0;
  const f = Number.parseInt(fixedCost || '0', 10) || 0;
  const m = Number.parseFloat(targetMargin || '0') || 0;

  const res = calculateUnitEconomics({
    netSellingPrice: p,
    hpp: h,
    shippingPerUnit: ship,
    variableCost: v,
    fixedCost: f,
  });
  const maxSup = calculateMaxSupplierPrice(p, m, ship);

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Kalkulator Bisnis & BEP (Preset V3)"
        subtitle="Simulasi margin, markup, kontribusi, BEP unit, dan harga supplier maksimal."
      />

      <div className="rounded-2xl border border-[#B79A67] bg-[#F1E7D5] p-3.5 text-sm text-[#293E35]">
        <strong>Catatan Simulasi:</strong> Kalkulator ini hanya alat bantu hitung — mengubah angka di sini tidak membuat transaksi, tidak mengubah stok, dan tidak mengubah harga jual sistem.
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            label="Preset Kategori V3"
            value={selectedPreset}
            onChange={(e) => handlePresetChange(e.target.value)}
          >
            {V3_CALCULATOR_PRESETS.map((pr) => (
              <option key={pr.group} value={pr.group}>
                {pr.label} ({formatIDR(pr.sellingPrice)})
              </option>
            ))}
          </Select>
          <Input label="Harga Jual Netto (IDR)" type="number" inputMode="numeric" min={0} value={netPrice} onChange={(e) => setNetPrice(e.target.value)} />
          <Input label="Modal Awal Barang (IDR)" type="number" inputMode="numeric" min={0} value={hpp} onChange={(e) => setHpp(e.target.value)} />
          <Input label="Ongkir / Alokasi per Unit (IDR)" type="number" inputMode="numeric" min={0} value={shippingPerUnit} onChange={(e) => setShippingPerUnit(e.target.value)} />
          <Input label="Biaya Variabel / Kemasan (IDR)" type="number" inputMode="numeric" min={0} value={varCost} onChange={(e) => setVarCost(e.target.value)} />
          <Input label="Biaya Tetap Sesi / CFD (IDR)" type="number" inputMode="numeric" min={0} value={fixedCost} onChange={(e) => setFixedCost(e.target.value)} />
          <Input label="Target Margin Supplier (%)" type="number" inputMode="numeric" min={0} max={95} value={targetMargin} onChange={(e) => setTargetMargin(e.target.value)} />
        </div>
      </Card>

      {res.warnings.length > 0 && (
        <div className="rounded-2xl border border-[#B43C2F]/30 bg-[#FBECE9] p-4 text-sm text-[#B43C2F]">
          {res.warnings.map((w) => (
            <div key={w}>⚠ {w}</div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard label="Modal Setelah Ongkir" value={formatIDR(res.landedHpp)} hint={`Modal ${formatIDR(h)} + Ongkir ${formatIDR(ship)}`} />
        <MetricCard label="Margin Kotor (Laba/Harga)" value={res.marginPct !== null ? `${res.marginPct}%` : 'N/A'} hint={`Laba kotor ${formatIDR(res.grossProfit)}`} />
        <MetricCard label="Markup (Laba/Modal)" value={res.markupPct !== null ? `${res.markupPct}%` : 'N/A'} />
        <MetricCard label="Kontribusi / Unit" value={formatIDR(res.contribution)} hint="Harga netto - modal - biaya variabel" />
        <MetricCard
          tone={res.bepAchievable ? 'primary' : 'danger'}
          label="BEP Unit"
          value={res.bepUnits !== null ? `${res.bepUnits} potong` : 'Tidak tercapai'}
        />
        <MetricCard tone="accent" label="Harga Supplier Maks" value={formatIDR(maxSup)} hint={`Target margin ${m}% + ongkir ${formatIDR(ship)}`} />
      </div>
    </div>
  );
}
