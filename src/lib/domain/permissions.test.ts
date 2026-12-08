import { describe, expect, it } from 'vitest';
import { hasPermission, normalizeRole, roleLabel } from './permissions';

describe('Akses Pengguna & Pemisahan Mode Tampilan (V4 Task 04)', () => {
  it('memberikan hak penuh kepada owner dan ibu (pemilik usaha tidak dikurangi haknya)', () => {
    for (const role of ['owner', 'ibu'] as const) {
      expect(hasPermission(role, 'view_hpp')).toBe(true);
      expect(hasPermission(role, 'view_finance')).toBe(true);
      expect(hasPermission(role, 'manage_finance')).toBe(true);
      expect(hasPermission(role, 'manage_settings')).toBe(true);
      expect(hasPermission(role, 'restore_backup')).toBe(true);
      expect(hasPermission(role, 'export_customers')).toBe(true);
      expect(hasPermission(role, 'manage_inventory')).toBe(true);
      expect(hasPermission(role, 'manage_orders')).toBe(true);
      expect(hasPermission(role, 'pos_void')).toBe(true);
    }
  });

  it('membatasi role kasir dan legacy operator dari HPP, keuangan, export pelanggan, settings, restore, dan void', () => {
    for (const role of ['kasir', 'operator'] as const) {
      expect(normalizeRole(role)).toBe('kasir');
      expect(hasPermission(role, 'pos_checkout')).toBe(true);
      expect(hasPermission(role, 'manage_cfd')).toBe(true);
      expect(hasPermission(role, 'manage_vouchers')).toBe(true);

      // Blocked permissions
      expect(hasPermission(role, 'view_hpp')).toBe(false);
      expect(hasPermission(role, 'view_finance')).toBe(false);
      expect(hasPermission(role, 'manage_finance')).toBe(false);
      expect(hasPermission(role, 'manage_settings')).toBe(false);
      expect(hasPermission(role, 'restore_backup')).toBe(false);
      expect(hasPermission(role, 'export_customers')).toBe(false);
      expect(hasPermission(role, 'pos_void')).toBe(false);
    }
    expect(roleLabel('ibu')).toContain('Ibu');
  });
});
