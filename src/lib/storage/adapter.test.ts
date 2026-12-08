import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../domain/seed';
import { keyForMode, localSingleDeviceAdapter } from './adapter';

describe('Ketahanan Penyimpanan Lokal (V4 Task 24)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('menyatakan supportsMultiDevice === false secara faktual', () => {
    expect(localSingleDeviceAdapter.kind).toBe('local_single_device');
    expect(localSingleDeviceAdapter.supportsMultiDevice).toBe(false);
  });

  it('menyimpan dan memuat ulang state (simulasi refresh/restart) serta menangani JSON rusak dengan aman', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    });

    const initial = createInitialState();
    const saveRes = localSingleDeviceAdapter.saveState('production', initial);
    expect(saveRes.ok).toBe(true);
    expect(saveRes.savedAt).toBeTruthy();

    const loaded = localSingleDeviceAdapter.loadState('production', () => createInitialState());
    expect(loaded.inventory.length).toBe(initial.inventory.length);

    // Simulasi JSON rusak -> fallback aman
    store.set(keyForMode('production'), '{corrupt-json');
    const fallbackState = localSingleDeviceAdapter.loadState('production', () => ({
      ...createInitialState(),
      inventory: [],
    }));
    expect(fallbackState.inventory).toEqual([]);
  });

  it('melaporkan kegagalan write (QuotaExceededError) secara eksplisit tanpa klaim sukses palsu', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError: penyimpanan penuh');
        },
      },
    });

    const res = localSingleDeviceAdapter.saveState('production', createInitialState());
    expect(res.ok).toBe(false);
    expect(res.error).toContain('QuotaExceededError');
  });
});
