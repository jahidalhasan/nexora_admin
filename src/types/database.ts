export type WorkspaceRole = 'owner' | 'admin' | 'manager' | 'member' | 'viewer';
export type MemberStatus = 'active' | 'suspended' | 'pending';
export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';
export type ProfileStatus = 'active' | 'inactive' | 'suspended';
export type CustomerStatus = 'active' | 'inactive' | 'lead' | 'churned';
export type ProductStatus = 'active' | 'draft' | 'archived' | 'out_of_stock';
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
export type PaymentStatus = 'unpaid' | 'paid' | 'partially_paid' | 'refunded' | 'failed';
export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern';
export type EmployeeStatus = 'active' | 'on_leave' | 'terminated';
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled';
export type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
export type EventType = 'meeting' | 'deadline' | 'reminder' | 'milestone' | 'other';
export type NotificationType = 'info' | 'success' | 'warning' | 'error' | 'system';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  job_title: string | null;
  phone: string | null;
  status: ProfileStatus;
  onboarding_completed: boolean;
  preferences: {
    theme?: 'light' | 'dark' | 'system';
    email_notifications?: boolean;
    in_app_notifications?: boolean;
    [key: string]: unknown;
  };
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  owner_id: string;
  settings: {
    currency?: string;
    timezone?: string;
    date_format?: string;
    [key: string]: unknown;
  };
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  status: MemberStatus;
  joined_at: string;
  created_at: string;
  updated_at: string;
  profile?: Profile;
}

export interface Invitation {
  id: string;
  workspace_id: string;
  email: string;
  role: Exclude<WorkspaceRole, 'owner'>;
  token: string;
  invited_by: string | null;
  status: InvitationStatus;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  workspace_id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  status: CustomerStatus;
  address: string | null;
  country: string | null;
  total_spent: number;
  notes: string | null;
  tags: string[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductCategory {
  id: string;
  workspace_id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  workspace_id: string;
  category_id: string | null;
  name: string;
  sku: string;
  description: string | null;
  price: number;
  cost_price: number;
  stock_quantity: number;
  low_stock_threshold: number;
  status: ProductStatus;
  image_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  category?: ProductCategory | null;
}

export interface Order {
  id: string;
  workspace_id: string;
  order_number: string;
  customer_id: string | null;
  status: OrderStatus;
  payment_status: PaymentStatus;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  shipping_address: string | null;
  notes: string | null;
  ordered_at: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  customer?: Pick<Customer, 'id' | 'name' | 'email' | 'company'> | null;
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  workspace_id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  sku: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  created_at: string;
}

export interface Employee {
  id: string;
  workspace_id: string;
  user_id: string | null;
  employee_code: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  department: string;
  job_title: string;
  employment_type: EmploymentType;
  status: EmployeeStatus;
  salary: number | null;
  joining_date: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  completed: boolean;
  due_date?: string;
}

export interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: PriorityLevel;
  start_date: string | null;
  end_date: string | null;
  progress: number;
  budget: number | null;
  milestones: ProjectMilestone[];
  owner_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  workspace_id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: PriorityLevel;
  assignee_id: string | null;
  due_date: string | null;
  position: number;
  tags: string[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
  project?: Pick<Project, 'id' | 'name'> | null;
  assignee?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'> | null;
}

export interface TaskComment {
  id: string;
  workspace_id: string;
  task_id: string;
  author_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  author?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'email'> | null;
}

export interface CalendarEvent {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  event_type: EventType;
  start_time: string;
  end_time: string;
  all_day: boolean;
  location: string | null;
  color: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  workspace_id: string;
  title: string;
  content: string;
  category: string;
  is_pinned: boolean;
  color: string;
  author_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  workspace_id: string | null;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  is_read: boolean;
  link: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  workspace_id: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_name: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface FileRecord {
  id: string;
  workspace_id: string;
  name: string;
  storage_path: string;
  bucket_id: string;
  mime_type: string;
  size_bytes: number;
  category: string;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportRecord {
  id: string;
  workspace_id: string;
  name: string;
  report_type: string;
  filters: Record<string, unknown>;
  format: 'csv' | 'pdf' | 'json';
  row_count: number;
  generated_by: string | null;
  created_at: string;
}

export interface AiConversation {
  id: string;
  workspace_id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AiMessage {
  id: string;
  workspace_id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model: string | null;
  created_at: string;
}
