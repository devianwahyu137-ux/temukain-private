'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  hasPermission,
  normalizeRole,
  type Permission,
  type ViewMode,
} from './domain/permissions';
import { createInitialSettings, createInitialState } from './domain/seed';
import type { AppState, Role } from './domain/types';
import { localSingleDeviceAdapter } from './storage/adapter';
import { isSupabaseConfigured } from './supabase';

export type DataMode = 'demo' | 'production';

const VIEW_MODE_KEY = 'temukain.viewMode';

export type ModuleId =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'orders'
  | 'finance'
  | 'traffic'
  | 'suppliers'
  | 'customers'
  | 'vouchers'
  | 'calculator'
  | 'reports'
  | 'website'
  | 'playbook'
  | 'settings';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface StorageStatus {
  ok: boolean;
  savedAt: string | null;
  error: string | null;
}

interface StoreContextValue {
  state: AppState;
  dataMode: DataMode;
  setDataMode: (mode: DataMode) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  can: (permission: Permission) => boolean;
  supportsMultiDevice: boolean;
  storageStatus: StorageStatus;
  isOnline: boolean;
  hydrated: boolean;
  supabaseEnabled: boolean;
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
  updateState: (updater: (prev: AppState) => AppState) => boolean;
  replaceState: (next: AppState) => void;
  setRole: (role: Role) => void;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function createEmptyProductionState(): AppState {
  return {
    version: 2,
    role: 'owner',
    settings: createInitialSettings(),
    inventory: [],
    movements: [],
    sales: [],
    orders: [],
    expenses: [],
    ledger: [],
    cashClosings: [],
    vouchers: [],
    cfdSessions: [],
    suppliers: [],
    purchaseOrders: [],
    customers: [],
    checks: {},
    auditLogs: [],
  };
}

function fallbackForMode(mode: DataMode): AppState {
  return mode === 'demo' ? createInitialState() : createEmptyProductionState();
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [dataMode, setDataModeState] = useState<DataMode>('demo');
  const [viewMode, setViewModeState] = useState<ViewMode>('pengelola');
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>({
    ok: true,
    savedAt: null,
    error: null,
  });
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const supabaseEnabled = isSupabaseConfigured();
  const adapter = localSingleDeviceAdapter;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(window.navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    try {
      const initialMode = adapter.loadMode();
      setDataModeState(initialMode);
      setState(adapter.loadState(initialMode, () => fallbackForMode(initialMode)));
      const savedView = window.localStorage.getItem(VIEW_MODE_KEY);
      if (savedView === 'sederhana' || savedView === 'pengelola') {
        setViewModeState(savedView);
      }
    } finally {
      setHydrated(true);
    }
  }, [adapter]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, type: ToastMessage['type'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(() => dismissToast(id), 4000);
    },
    [dismissToast],
  );

  useEffect(() => {
    if (!hydrated) return;
    adapter.saveMode(dataMode);
    const res = adapter.saveState(dataMode, state);
    if (res.ok) {
      setStorageStatus({ ok: true, savedAt: res.savedAt ?? new Date().toISOString(), error: null });
    } else {
      const msg = res.error ?? 'Gagal menyimpan ke penyimpanan lokal perangkat.';
      setStorageStatus((prev) => ({ ok: false, savedAt: prev.savedAt, error: msg }));
      notify(`Penyimpanan lokal gagal: ${msg} Segera ekspor Backup JSON.`, 'error');
    }
  }, [state, dataMode, hydrated, adapter, notify]);

  const setDataMode = useCallback(
    (mode: DataMode) => {
      setDataModeState(mode);
      setState(adapter.loadState(mode, () => fallbackForMode(mode)));
    },
    [adapter],
  );

  const setViewMode = useCallback((mode: ViewMode) => {
    setViewModeState(mode);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VIEW_MODE_KEY, mode);
    }
  }, []);

  const can = useCallback(
    (permission: Permission) => hasPermission(state.role, permission),
    [state.role],
  );

  const updateState = useCallback(
    (updater: (prev: AppState) => AppState): boolean => {
      let ok = true;
      let errMsg = '';
      setState((prev) => {
        try {
          return updater(prev);
        } catch (err) {
          ok = false;
          errMsg = err instanceof Error ? err.message : 'Terjadi kesalahan operasi.';
          return prev;
        }
      });
      if (!ok && errMsg) {
        notify(errMsg, 'error');
      }
      return ok;
    },
    [notify],
  );

  const replaceState = useCallback((next: AppState) => {
    setState(next);
  }, []);

  const setRole = useCallback((role: Role) => {
    setState((prev) => ({ ...prev, role: normalizeRole(role) }));
  }, []);

  return (
    <StoreContext.Provider
      value={{
        state,
        dataMode,
        setDataMode,
        viewMode,
        setViewMode,
        can,
        supportsMultiDevice: adapter.supportsMultiDevice,
        storageStatus,
        isOnline,
        hydrated,
        supabaseEnabled,
        activeModule,
        setActiveModule,
        updateState,
        replaceState,
        setRole,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore harus digunakan di dalam StoreProvider.');
  }
  return ctx;
}
