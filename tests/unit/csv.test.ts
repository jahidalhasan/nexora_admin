import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseCsvText, toCsvString, validateCsvRows } from '@/lib/csv';

describe('csv utilities', () => {
  it('serializes rows and neutralizes spreadsheet formula injection', () => {
    const csv = toCsvString(
      [{ name: 'Alice, Inc.', formula: '=SUM(A1:A2)' }],
      [
        { key: 'name', header: 'Name' },
        { key: 'formula', header: 'Formula' },
      ],
    );
    expect(csv).toContain('"Alice, Inc."');
    expect(csv).toContain("'=SUM(A1:A2)");
  });

  it('parses RFC-4180 CSV text with quoted commas', () => {
    const raw = 'Name,Email,Company\n"Jane Doe",jane@example.com,"Acme, LLC"\nBob,bob@example.com,Beta';
    const parsed = parseCsvText(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toEqual({
      name: 'Jane Doe',
      email: 'jane@example.com',
      company: 'Acme, LLC',
    });
  });

  it('validates parsed CSV rows with Zod and reports row-level errors', () => {
    const schema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
    });
    const result = validateCsvRows(
      [
        { name: 'Valid User', email: 'valid@nexora.dev' },
        { name: 'X', email: 'bad-email' },
      ],
      schema,
    );
    expect(result.validRows).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rowNumber).toBe(3);
  });
});
