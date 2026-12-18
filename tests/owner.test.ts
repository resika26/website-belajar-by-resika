import { afterEach, describe, expect, it, vi } from 'vitest';
import { isAllowedOwnerEmail } from '../src/lib/supabase/owner';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('pembatasan akun pemilik', () => {
  it('menolak semua akun jika email pemilik belum dikonfigurasi', () => {
    vi.stubEnv('ALLOWED_USER_EMAIL', '');
    expect(isAllowedOwnerEmail('siswa@example.com')).toBe(false);
  });

  it('hanya mengizinkan email pemilik yang cocok tanpa membedakan kapital', () => {
    vi.stubEnv('ALLOWED_USER_EMAIL', 'siswa@example.com');
    expect(isAllowedOwnerEmail('SISWA@example.com')).toBe(true);
    expect(isAllowedOwnerEmail('orang-lain@example.com')).toBe(false);
  });
});
