import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from '@/schemas/auth';
import { workspaceSchema } from '@/schemas/workspace';
import { customerSchema, productSchema } from '@/schemas/commerce';
import { taskSchema } from '@/schemas/operations';

describe('Zod schemas', () => {
  it('validates login and registration rules', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'password1' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'bad', password: '123' }).success).toBe(false);

    expect(
      registerSchema.safeParse({
        fullName: 'Jane Doe',
        email: 'jane@nexora.dev',
        password: 'Password1',
        confirmPassword: 'Password2',
      }).success,
    ).toBe(false);
  });

  it('validates workspace slug constraints', () => {
    expect(workspaceSchema.safeParse({ name: 'Acme', slug: 'acme-ops' }).success).toBe(true);
    expect(workspaceSchema.safeParse({ name: 'Acme', slug: 'Acme Ops!' }).success).toBe(false);
  });

  it('validates commerce and task schemas', () => {
    expect(
      customerSchema.safeParse({ name: 'Elena', email: 'elena@acme.io', status: 'active' }).success,
    ).toBe(true);
    expect(
      productSchema.safeParse({
        name: 'License',
        sku: 'LIC-01',
        price: -10,
        cost_price: 0,
        stock_quantity: 5,
        low_stock_threshold: 2,
        status: 'active',
      }).success,
    ).toBe(false);
    expect(
      taskSchema.safeParse({ title: 'Audit RLS', status: 'todo', priority: 'high' }).success,
    ).toBe(true);
  });
});
