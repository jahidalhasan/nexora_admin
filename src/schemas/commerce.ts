import { z } from 'zod';

export const customerSchema = z.object({
  name: z.string().trim().min(2, 'Customer name is required'),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().optional().or(z.literal('')),
  company: z.string().trim().optional().or(z.literal('')),
  status: z.enum(['active', 'inactive', 'lead', 'churned']),
  country: z.string().trim().optional().or(z.literal('')),
  address: z.string().trim().optional().or(z.literal('')),
  notes: z.string().trim().optional().or(z.literal('')),
});

export const productCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required'),
  description: z.string().trim().optional().or(z.literal('')),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required'),
  sku: z.string().trim().min(2, 'SKU is required'),
  category_id: z.string().optional().or(z.literal('')),
  description: z.string().trim().optional().or(z.literal('')),
  price: z.number().min(0, 'Price must be 0 or greater'),
  cost_price: z.number().min(0, 'Cost must be 0 or greater'),
  stock_quantity: z.number().int().min(0, 'Stock must be 0 or greater'),
  low_stock_threshold: z.number().int().min(0, 'Threshold must be 0 or greater'),
  status: z.enum(['active', 'draft', 'archived', 'out_of_stock']),
  image_url: z.string().trim().url('Must be a valid URL').optional().or(z.literal('')),
});

export const orderSchema = z.object({
  order_number: z.string().trim().min(2, 'Order number is required'),
  customer_id: z.string().optional().or(z.literal('')),
  status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']),
  payment_status: z.enum(['unpaid', 'paid', 'partially_paid', 'refunded', 'failed']),
  tax_amount: z.number().min(0),
  discount_amount: z.number().min(0),
  shipping_address: z.string().trim().optional().or(z.literal('')),
  notes: z.string().trim().optional().or(z.literal('')),
});

export type CustomerInput = z.infer<typeof customerSchema>;
export type ProductCategoryInput = z.infer<typeof productCategorySchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type OrderInput = z.infer<typeof orderSchema>;
