import type { Role } from './types';

export type CanonicalRole = 'owner' | 'ibu' | 'kasir';
export type ViewMode = 'pengelola' | 'sederhana';

export type Permission =
  | 'view_hpp'
  | 'view_finance'
  | 'manage_finance'
  | 'manage_settings'
  | 'restore_backup'
  | 'export_customers'
  | 'manage_inventory'
  | 'manage_orders'
  | 'pos_checkout'
  | 'pos_void'
  | 'manage_cfd'
  | 'manage_vouchers'
  | 'view_reports';

const ALL_PERMISSIONS: readonly Permission[] = [
  'view_hpp',
  'view_finance',
  'manage_finance',
  'manage_settings',
  'restore_backup',
  'export_customers',
  'manage_inventory',
  'manage_orders',
  'pos_checkout',
  'pos_void',
  'manage_cfd',
  'manage_vouchers',
  'view_reports',
];

const ROLE_PERMISSIONS: Record<CanonicalRole, ReadonlySet<Permission>> = {
  owner: new Set(ALL_PERMISSIONS),
  // Ibu adalah pemilik usaha/workshop: hak penuh tidak dikurangi
  ibu: new Set(ALL_PERMISSIONS),
  // Kasir: hanya POS, Live CFD, baca stok publik, lihat/terbitkan voucher POS
  kasir: new Set<Permission>(['pos_checkout', 'manage_cfd', 'manage_vouchers']),
};

export function normalizeRole(role: Role | string): CanonicalRole {
  if (role === 'owner' || role === 'ibu') return role;
  if (role === 'kasir' || role === 'operator') return 'kasir';
  return 'kasir';
}

/**
 * Otorisasi berbasis role keamanan (bukan ViewMode).
 * ViewMode (sederhana vs pengelola) hanya preferensi tampilan.
 */
export function hasPermission(role: Role | string, permission: Permission): boolean {
  const canonical = normalizeRole(role);
  return ROLE_PERMISSIONS[canonical].has(permission);
}

export function roleLabel(role: Role | string): string {
  const canonical = normalizeRole(role);
  if (canonical === 'owner') return 'Owner';
  if (canonical === 'ibu') return 'Ibu (Pemilik Usaha)';
  return 'Kasir';
}
