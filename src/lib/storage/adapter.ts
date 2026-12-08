import type { DataMode } from '../store';
import type { AppState } from '../domain/types';

export interface SaveResult {
  ok: boolean;
  error?: string;
  savedAt?: string;
}

export interface StorageAdapter {
  readonly kind: 'local_single_device' | 'supabase_shared';
  readonly supportsMultiDevice: boolean;
  loadMode(): DataMode;
  saveMode(mode: DataMode): boolean;
  loadState(mode: DataMode, fallback: () => AppState): AppState;
  saveState(mode: DataMode, state: AppState): SaveResult;
}

const MODE_KEY = 'temukain.mode';
const DEMO_KEY = 'kainops.v2';
const PROD_KEY = 'temukain.prod.v1';

export function keyForMode(mode: DataMode): string {
  return mode === 'demo' ? DEMO_KEY : PROD_KEY;
}

export const localSingleDeviceAdapter: StorageAdapter = {
  kind: 'local_single_device',
  supportsMultiDevice: false,

  loadMode(): DataMode {
    if (typeof window === 'undefined') return 'demo';
    const saved = window.localStorage.getItem(MODE_KEY);
    return saved === 'production' ? 'production' : 'demo';
  },

  saveMode(mode: DataMode): boolean {
    if (typeof window === 'undefined') return true;
    try {
      window.localStorage.setItem(MODE_KEY, mode);
      return true;
    } catch {
      return false;
    }
  },

  loadState(mode: DataMode, fallback: () => AppState): AppState {
    if (typeof window === 'undefined') return fallback();
    try {
      const raw = window.localStorage.getItem(keyForMode(mode));
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        if (parsed && Array.isArray(parsed.inventory)) {
          const s = parsed.settings;
          parsed.settings = {
            ...s,
            businessName: s?.businessName?.trim() ? s.businessName : 'Temu Kain',
            address: s?.address?.trim()
              ? s.address
              : 'Wukirsari, Baleharjo, Wonosari, Gunungkidul, DI Yogyakarta',
            waNumber: s?.waNumber?.trim() ? s.waNumber : '08813858262',
            instagramHandle: s?.instagramHandle?.trim() ? s.instagramHandle : '@temukain_',
          };
          return parsed;
        }
      }
    } catch {
      // Corrupt localStorage falls back safely
    }
    return fallback();
  },

  saveState(mode: DataMode, state: AppState): SaveResult {
    if (typeof window === 'undefined') return { ok: true };
    try {
      window.localStorage.setItem(keyForMode(mode), JSON.stringify(state));
      return { ok: true, savedAt: new Date().toISOString() };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal menulis ke localStorage perangkat (kuota penuh atau mode privat).',
      };
    }
  },
};
