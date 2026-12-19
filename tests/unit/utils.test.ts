import { describe, expect, it } from 'vitest';
import {
  cn,
  formatBytes,
  formatCurrency,
  formatDate,
  formatNumber,
  getInitials,
  slugify,
} from '@/lib/utils';

describe('utils', () => {
  it('merges tailwind classes cleanly', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });

  it('formats currency and numbers', () => {
    expect(formatCurrency(1250.5)).toBe('$1,250.50');
    expect(formatNumber(10240)).toBe('10,240');
  });

  it('formats dates and handles invalid values safely', () => {
    expect(formatDate('2026-05-15T10:00:00Z')).toBe('May 15, 2026');
    expect(formatDate(null)).toBe('—');
    expect(formatDate('not-a-date')).toBe('—');
  });

  it('formats byte sizes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
  });

  it('generates clean URL slugs and initials', () => {
    expect(slugify('  Acme Cloud Ops!  ')).toBe('acme-cloud-ops');
    expect(getInitials('Elena Vance')).toBe('EV');
    expect(getInitials('Alex')).toBe('AL');
    expect(getInitials('')).toBe('NX');
  });
});
