import QRCode from 'qrcode';
import { itemStatusLabel } from './labels';
import type { AppState } from './types';
import { PUBLIC_CATEGORY_MAP } from './v3';

export interface PublicCatalogProduct {
  publicId: string;
  name: string;
  category: string;
  motif: string;
  color: string;
  material: string;
  size: string;
  priceIdr: number;
  availability: string;
  bundleEligible: boolean;
  image: string | null;
  description?: string;
}

export interface PublicCatalogDocument {
  schemaVersion: 1;
  generatedAt: string;
  availabilityNotice: string;
  publicProfile: {
    name: string;
    tagline: string;
    salesTagline: string;
    address: string;
    whatsappUrl: string | null;
    instagramHandle: string | null;
    facebookUrl: string | null;
    tiktokUrl: string | null;
    mapsUrl: string | null;
    websiteUrl: string | null;
  };
  upcomingEvent: {
    title: string;
    dateText: string;
    timeText: string;
    endAtIso: string;
    location: string;
  } | null;
  products: PublicCatalogProduct[];
}

function cleanHttpsUrl(raw: string | undefined, verified: boolean | undefined): string | null {
  if (!verified || !raw) return null;
  const t = raw.trim();
  if (!/^https:\/\/[^\s]+$/i.test(t)) return null;
  return t;
}

export function buildPublicCatalogDocument(
  state: AppState,
  opts: { selectedSkus: string[]; approvedImages?: Record<string, string>; now?: Date },
): PublicCatalogDocument {
  const now = opts.now ?? new Date();
  const s = state.settings;
  const pc = s.publicConfig;

  const waDigits = (s.waNumber ?? '').replace(/\D/g, '');
  const waIntl = waDigits.startsWith('0') ? `62${waDigits.slice(1)}` : waDigits;
  const whatsappUrl =
    pc?.waVerified && waIntl.length >= 9 ? `https://wa.me/${waIntl}` : null;

  let upcomingEvent: PublicCatalogDocument['upcomingEvent'] = null;
  if (pc?.cfdTitle?.trim() && pc?.cfdEndAtIso) {
    const endMs = Date.parse(pc.cfdEndAtIso);
    if (!Number.isNaN(endMs) && now.getTime() <= endMs) {
      upcomingEvent = {
        title: pc.cfdTitle.trim(),
        dateText: pc.cfdDateText.trim(),
        timeText: pc.cfdTimeText.trim(),
        endAtIso: pc.cfdEndAtIso,
        location: pc.cfdLocation.trim(),
      };
    }
  }

  const selectedSet = new Set(opts.selectedSkus);
  const products: PublicCatalogProduct[] = state.inventory
    .filter((item) => selectedSet.has(item.sku))
    .map((item) => {
      // Hanya stok Ready yang boleh dinyatakan Tersedia
      const availability = item.status === 'Ready' ? 'Tersedia' : itemStatusLabel(item.status);
      const approvedImg = opts.approvedImages?.[item.sku]?.trim() || null;
      return {
        publicId: item.sku,
        name: item.name,
        category: PUBLIC_CATEGORY_MAP[item.categoryPrefix] ?? 'Lainnya',
        motif: item.motif || '',
        color: item.color ?? '',
        material: item.material ?? '',
        size: item.dimensions || '',
        priceIdr: item.price,
        availability,
        bundleEligible: Boolean(item.bundleEligible) && item.status === 'Ready',
        image: approvedImg && /^https:\/\/[^\s]+$/i.test(approvedImg) ? approvedImg : null,
      };
    });

  return {
    schemaVersion: 1,
    generatedAt: now.toISOString(),
    availabilityNotice:
      'Ketersediaan stok diperbarui berkala; konfirmasi ketersediaan melalui WhatsApp atau Instagram DM.',
    publicProfile: {
      name: s.businessName || 'Temu Kain',
      tagline: 'Dari kain menjadi cerita.',
      salesTagline: 'Pilih kainnya, kami jahitkan.',
      address: s.address || 'Wukirsari, Baleharjo, Wonosari, Gunungkidul, DI Yogyakarta',
      whatsappUrl,
      instagramHandle: pc?.instagramVerified ? (s.instagramHandle?.trim() || null) : null,
      facebookUrl: cleanHttpsUrl(pc?.facebookUrl, pc?.facebookVerified),
      tiktokUrl: cleanHttpsUrl(pc?.tiktokUrl, pc?.tiktokVerified),
      mapsUrl: cleanHttpsUrl(pc?.mapsUrl, pc?.mapsVerified),
      websiteUrl: cleanHttpsUrl(pc?.websiteUrl, pc?.websiteVerified),
    },
    upcomingEvent,
    products,
  };
}

export async function generateVerifiedMultilinkQrSvg(
  websiteUrl: string | undefined,
  websiteVerified: boolean | undefined,
): Promise<string> {
  const valid = cleanHttpsUrl(websiteUrl, websiteVerified);
  if (!valid) {
    throw new Error('QR hanya dapat dibuat setelah URL website HTTPS diverifikasi.');
  }
  return QRCode.toString(valid, {
    type: 'svg',
    margin: 2,
    width: 256,
    color: { dark: '#293E35', light: '#F3EBDD' },
  });
}
