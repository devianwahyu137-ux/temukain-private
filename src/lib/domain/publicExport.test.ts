import { describe, expect, it } from 'vitest';
import { buildPublicCatalogDocument, generateVerifiedMultilinkQrSvg } from './publicExport';
import { createInitialState } from './seed';

describe('Website & Katalog Handoff (V4 Task 23)', () => {
  it('menghasilkan schemaVersion 1 allowlist tanpa HPP, minimumPrice, supplier, note, photoDataUrl, atau PII', () => {
    let state = createInitialState();
    const targetItem = state.inventory.find((i) => i.status === 'Ready');
    expect(targetItem).toBeDefined();
    const sku = targetItem!.sku;

    state = {
      ...state,
      inventory: state.inventory.map((i) =>
        i.sku === sku
          ? {
              ...i,
              hpp: 55000,
              minimumPrice: 95000,
              supplierId: 'SUP-RAHASIA',
              note: 'Catatan internal sensitif',
              photoDataUrl: 'data:image/png;base64,RAHASIA',
            }
          : i,
      ),
    };

    const doc = buildPublicCatalogDocument(state, {
      selectedSkus: [sku],
      approvedImages: { [sku]: 'https://cdn.temukain.example/kain-1.jpg' },
      now: new Date('2026-12-08T10:00:00+07:00'),
    });

    expect(doc.schemaVersion).toBe(1);
    expect(doc.products).toHaveLength(1);
    expect(doc.products[0]).toMatchObject({
      publicId: sku,
      name: targetItem!.name,
      priceIdr: targetItem!.price,
      availability: 'Tersedia',
      image: 'https://cdn.temukain.example/kain-1.jpg',
    });

    const rawJson = JSON.stringify(doc);
    expect(rawJson).not.toContain('hpp');
    expect(rawJson).not.toContain('minimumPrice');
    expect(rawJson).not.toContain('SUP-RAHASIA');
    expect(rawJson).not.toContain('Catatan internal sensitif');
    expect(rawJson).not.toContain('photoDataUrl');
    expect(rawJson).not.toContain('base64,RAHASIA');
    expect(rawJson).not.toContain('customers');
  });

  it('menyembunyikan tautan unverified menjadi null dan menyembunyikan agenda CFD yang sudah kedaluwarsa', () => {
    let state = createInitialState();
    state = {
      ...state,
      settings: {
        ...state.settings,
        waNumber: '081234567890',
        instagramHandle: '@temukain_',
        publicConfig: {
          waVerified: false,
          instagramVerified: false,
          facebookUrl: 'https://facebook.com/temukain',
          facebookVerified: false,
          tiktokUrl: 'https://tiktok.com/@temukain',
          tiktokVerified: true,
          mapsUrl: 'http://insecure.example/maps',
          mapsVerified: true,
          websiteUrl: 'https://temukain.id',
          websiteVerified: false,
          cfdTitle: 'Launching CFD',
          cfdDateText: 'Minggu, 13 Desember 2026',
          cfdTimeText: '06.00 – 10.00 WIB',
          cfdEndAtIso: '2026-12-13T10:00:00+07:00',
          cfdLocation: 'Alun-Alun Wonosari',
        },
      },
    };

    const beforeEnd = buildPublicCatalogDocument(state, {
      selectedSkus: [],
      now: new Date('2026-12-13T09:00:00+07:00'),
    });
    expect(beforeEnd.publicProfile.whatsappUrl).toBeNull();
    expect(beforeEnd.publicProfile.instagramHandle).toBeNull();
    expect(beforeEnd.publicProfile.facebookUrl).toBeNull();
    expect(beforeEnd.publicProfile.tiktokUrl).toBe('https://tiktok.com/@temukain');
    expect(beforeEnd.publicProfile.mapsUrl).toBeNull(); // http bukan https
    expect(beforeEnd.publicProfile.websiteUrl).toBeNull();
    expect(beforeEnd.upcomingEvent?.title).toBe('Launching CFD');

    const afterEnd = buildPublicCatalogDocument(state, {
      selectedSkus: [],
      now: new Date('2026-12-13T10:01:00+07:00'),
    });
    expect(afterEnd.upcomingEvent).toBeNull();
  });

  it('barang non-Ready tidak pernah ditandai Tersedia dan bundleEligible false', () => {
    let state = createInitialState();
    const first = state.inventory[0];
    state = {
      ...state,
      inventory: state.inventory.map((i, idx) =>
        idx === 0 ? { ...i, status: 'Reserved', bundleEligible: true } : i,
      ),
    };

    const doc = buildPublicCatalogDocument(state, { selectedSkus: [first.sku] });
    expect(doc.products[0].availability).not.toBe('Tersedia');
    expect(doc.products[0].bundleEligible).toBe(false);
  });

  it('QR multilink ditolak bila belum verified atau bukan HTTPS, dan menghasilkan SVG bila verified HTTPS', async () => {
    await expect(generateVerifiedMultilinkQrSvg('https://temukain.id', false)).rejects.toThrow();
    await expect(generateVerifiedMultilinkQrSvg('http://temukain.id', true)).rejects.toThrow();
    const svg = await generateVerifiedMultilinkQrSvg('https://temukain.id', true);
    expect(svg).toContain('<svg');
  });
});
