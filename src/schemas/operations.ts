import { z } from 'zod';

export const employeeSchema = z.object({
  employee_code: z.string().trim().optional().or(z.literal('')),
  full_name: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().optional().or(z.literal('')),
  department: z.string().trim().min(2, 'Department is required'),
  job_title: z.string().trim().min(2, 'Job title is required'),
  employment_type: z.enum(['full_time', 'part_time', 'contract', 'intern']),
  status: z.enum(['active', 'on_leave', 'terminated']),
  joining_date: z.string().min(4, 'Joining date is required'),
});

export const projectSchema = z.object({
  name: z.string().trim().min(2, 'Project name is required'),
  description: z.string().trim().optional().or(z.literal('')),
  status: z.enum(['planning', 'active', 'on_hold', 'completed', 'cancelled']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  start_date: z.string().optional().or(z.literal('')),
  end_date: z.string().optional().or(z.literal('')),
  progress: z.number().int().min(0).max(100),
  budget: z.number().min(0).optional(),
});

export const taskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required'),
  description: z.string().trim().optional().or(z.literal('')),
  project_id: z.string().optional().or(z.literal('')),
  assignee_id: z.string().optional().or(z.literal('')),
  status: z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'done']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  due_date: z.string().optional().or(z.literal('')),
});

export const eventSchema = z.object({
  title: z.string().trim().min(2, 'Event title is required'),
  description: z.string().trim().optional().or(z.literal('')),
  event_type: z.enum(['meeting', 'deadline', 'reminder', 'milestone', 'other']),
  start_time: z.string().min(1, 'Start time is required'),
  end_time: z.string().min(1, 'End time is required'),
  location: z.string().trim().optional().or(z.literal('')),
  color: z.string().min(4),
});

export const noteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  content: z.string(),
  category: z.string().trim().min(1, 'Category is required'),
  is_pinned: z.boolean(),
});

export type EmployeeInput = z.infer<typeof employeeSchema>;
export type ProjectInput = z.infer<typeof projectSchema>;
export type TaskInput = z.infer<typeof taskSchema>;
export type EventInput = z.infer<typeof eventSchema>;
export type NoteInput = z.infer<typeof noteSchema>;
