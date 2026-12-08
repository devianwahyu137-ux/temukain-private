import { describe, expect, it } from 'vitest';
import { computeDashboardMetrics } from './finance';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';
import {
  cancelTailoringOrder,
  createTailoringDraft,
  createTailoringOrder,
  updateTailoringOrder,
} from './tailoring';
import { applyV3Migration } from './v3';

describe('Pesanan Jahit, Konsultasi Draft, DP & Reservasi (V4 Task 12)', () => {
  it('draft konsultasi boleh tanpa tarif/kuota, sedangkan order final diblokir jika data penting kosong', () => {
    let state = createInitialState();
    expect(state.settings.rateHem).toBeNull();
    expect(state.settings.tailoringQuotaWeekly).toBeNull();

    // Draft berhasil tanpa tarif/kuota dan tidak mereservasi SKU
    state = createTailoringDraft(state, {
      isServiceOnly: false,
      sku: 'BR-001',
      customerName: 'Bu Rina',
      model: 'blus',
      measurements: 'LD 98, PB 68',
    });
    expect(state.orders[0].status).toBe('Draft');
    expect(state.inventory.find((i) => i.sku === 'BR-001')?.status).toBe('Ready');
    expect(computeDashboardMetrics(state).activeOrderCount).toBe(0);

    // Order final diblokir saat kuota/tarif kosong atau belum dicek Ibu
    expect(() =>
      createTailoringOrder(state, {
        isServiceOnly: false,
        sku: 'BR-001',
        customerName: 'Bu Rina',
        model: 'hem',
        deposit: 100_000,
        method: 'Tunai',
        dueDate: '2099-01-01',
        fabricCheckedByIbu: true,
      }),
    ).toThrow(/Kuota/);

    // Isi settings tetapi fabricCheckedByIbu = false tetap ditolak
    state.settings.tailoringQuotaWeekly = 3;
    state.settings.rateHem = 80_000;
    state.settings.estProductionCost = 50_000;
    expect(() =>
      createTailoringOrder(state, {
        isServiceOnly: false,
        sku: 'BR-001',
        customerName: 'Bu Rina',
        model: 'hem',
        deposit: 100_000,
        method: 'Tunai',
        dueDate: '2099-01-01',
        fabricCheckedByIbu: false,
      }),
    ).toThrow(/Ibu/);
  });

  it('reserved SKU tidak bisa dijual di POS, DP & pelunasan tidak double count, dan kain terpotong tidak dilepas otomatis', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.rateHem = 80_000;
    state.settings.estProductionCost = 50_000;

    // Paket kain BR-001 (120k) + Hem (80k) = 200k, DP 100k
    state = createTailoringOrder(state, {
      isServiceOnly: false,
      sku: 'BR-001',
      customerName: 'Pak Joko',
      model: 'hem',
      deposit: 100_000,
      method: 'Tunai',
      dueDate: '2099-02-01',
      fabricCheckedByIbu: true,
      customerApproved: true,
    });
    expect(state.inventory.find((i) => i.sku === 'BR-001')?.status).toBe('Reserved');

    // Reserved SKU ditolak di POS
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'pos-reserved',
        items: [{ sku: 'BR-001', discount: 0 }],
        channel: 'CFD',
        paymentMethod: 'Tunai',
        exactCash: true,
      }),
    ).toThrow(/Reserved/);

    // Sebelum selesai: omzet 0, DP liability 100k
    let m = computeDashboardMetrics(state);
    expect(m.orderRevenue).toBe(0);
    expect(m.depositLiability).toBe(100_000);

    // Selesai & lunas -> omzet 200k (tidak double count 100k + 200k)
    state = updateTailoringOrder(state, {
      orderId: state.orders[0].id,
      paymentAmount: 100_000,
      status: 'Selesai',
      method: 'Tunai',
    });
    m = computeDashboardMetrics(state);
    expect(m.orderRevenue).toBe(200_000);
    expect(m.depositLiability).toBe(0);

    // Jasa jahit saja (service-only) tidak menambah omzet kain
    state = createTailoringOrder(state, {
      isServiceOnly: true,
      customerName: 'Bu Ani',
      model: 'hem',
      deposit: 40_000,
      method: 'Tunai',
      dueDate: '2099-02-05',
      fabricCheckedByIbu: true,
      customerApproved: true,
    });
    expect(state.orders[0].fabricPrice).toBe(0);
    expect(state.orders[0].hppSnapshot).toBe(0);

    // Pembatalan kain sudah dipotong tidak boleh melepas SKU menjadi Ready
    state = createTailoringOrder(state, {
      isServiceOnly: false,
      sku: 'BR-002',
      customerName: 'Pak Budi',
      model: 'hem',
      deposit: 100_000,
      method: 'Tunai',
      dueDate: '2099-02-10',
      fabricCheckedByIbu: true,
    });
    expect(() =>
      cancelTailoringOrder(state, state.orders[0].id, {
        refundAmount: 0,
        method: 'Tunai',
        releaseSku: true,
        fabricAlreadyCut: true,
        reason: 'Batal setelah potong',
      }),
    ).toThrow(/sudah dipotong/);
  });

  it('antrean produksi menegakkan transisi status sah, alasan Tertunda wajib, dan mencatat statusHistory', () => {
    let state = createInitialState();
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.rateHem = 80_000;
    state.settings.estProductionCost = 50_000;

    state = createTailoringOrder(state, {
      isServiceOnly: true,
      customerName: 'Pak Hadi',
      model: 'hem',
      deposit: 40_000,
      method: 'Tunai',
      dueDate: '2026-12-01',
      assignee: 'Ibu',
      measurementDetails: { lingkarDada: '104', panjangBaju: '72' },
      fabricCheckedByIbu: true,
    });
    const orderId = state.orders[0].id;

    // Tertunda tanpa alasan ditolak
    expect(() =>
      updateTailoringOrder(state, {
        orderId,
        status: 'Tertunda',
      }),
    ).toThrow(/Alasan penundaan/);

    // Tertunda dengan alasan berhasil & tercatat di statusHistory
    state = updateTailoringOrder(state, {
      orderId,
      status: 'Tertunda',
      statusReason: 'Menunggu konfirmasi panjang lengan',
    });
    expect(state.orders[0].status).toBe('Tertunda');
    expect(state.orders[0].statusHistory?.[0].to).toBe('Tertunda');

    // Lanjut Dalam pengerjaan -> Selesai & Lunas
    state = updateTailoringOrder(state, {
      orderId,
      status: 'Dalam pengerjaan',
      statusReason: 'Ukuran dikonfirmasi',
    });
    state = updateTailoringOrder(state, {
      orderId,
      status: 'Selesai',
      paymentAmount: 40_000,
      method: 'Tunai',
    });
    expect(state.orders[0].status).toBe('Selesai');
    expect(computeDashboardMetrics(state).orderRevenue).toBe(80_000);

    // Setelah Selesai, tidak boleh pindah status ke Fitting
    expect(() =>
      updateTailoringOrder(state, {
        orderId,
        status: 'Fitting',
      }),
    ).toThrow(/tidak diizinkan/);
  });
});
