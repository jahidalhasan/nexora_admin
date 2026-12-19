import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  CalendarDays,
  CheckSquare,
  FileBarChart2,
  FolderKanban,
  HardDrive,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  StickyNote,
  UserCheck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  group: 'Overview' | 'Operations' | 'Work' | 'Intelligence' | 'System';
  keywords?: string[];
}

export const NAVIGATION_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/',
    icon: LayoutDashboard,
    group: 'Overview',
    keywords: ['home', 'kpi', 'metrics', 'overview'],
  },
  {
    label: 'Analytics',
    to: '/analytics',
    icon: BarChart3,
    group: 'Overview',
    keywords: ['charts', 'revenue', 'growth', 'statistics'],
  },
  {
    label: 'Reports',
    to: '/reports',
    icon: FileBarChart2,
    group: 'Overview',
    keywords: ['export', 'csv', 'pdf'],
  },
  {
    label: 'Customers',
    to: '/customers',
    icon: Users,
    group: 'Operations',
    keywords: ['crm', 'clients', 'contacts'],
  },
  {
    label: 'Products',
    to: '/products',
    icon: Package,
    group: 'Operations',
    keywords: ['catalog', 'inventory', 'sku', 'stock'],
  },
  {
    label: 'Orders',
    to: '/orders',
    icon: ShoppingCart,
    group: 'Operations',
    keywords: ['sales', 'invoices', 'payments'],
  },
  {
    label: 'Employees',
    to: '/employees',
    icon: UserCheck,
    group: 'Operations',
    keywords: ['hr', 'staff', 'directory', 'departments'],
  },
  {
    label: 'Projects',
    to: '/projects',
    icon: FolderKanban,
    group: 'Work',
    keywords: ['milestones', 'roadmap'],
  },
  {
    label: 'Tasks',
    to: '/tasks',
    icon: CheckSquare,
    group: 'Work',
    keywords: ['kanban', 'todo', 'board'],
  },
  {
    label: 'Calendar',
    to: '/calendar',
    icon: CalendarDays,
    group: 'Work',
    keywords: ['events', 'meetings', 'deadlines'],
  },
  {
    label: 'Notes',
    to: '/notes',
    icon: StickyNote,
    group: 'Work',
    keywords: ['docs', 'memos', 'pinned'],
  },
  {
    label: 'Files',
    to: '/files',
    icon: HardDrive,
    group: 'Work',
    keywords: ['storage', 'uploads', 'documents'],
  },
  {
    label: 'AI Assistant',
    to: '/ai-assistant',
    icon: Bot,
    group: 'Intelligence',
    keywords: ['chat', 'copilot', 'llm'],
  },
  {
    label: 'Users & Roles',
    to: '/users',
    icon: UserCog,
    group: 'System',
    keywords: ['team', 'members', 'rbac', 'invitations'],
  },
  {
    label: 'Notifications',
    to: '/notifications',
    icon: Bell,
    group: 'System',
    keywords: ['alerts', 'inbox'],
  },
  {
    label: 'Activity Logs',
    to: '/activity',
    icon: Activity,
    group: 'System',
    keywords: ['audit', 'history', 'events'],
  },
  {
    label: 'Settings',
    to: '/settings',
    icon: Settings,
    group: 'System',
    keywords: ['preferences', 'profile', 'workspace', 'security', 'theme'],
  },
];

export const NAV_GROUPS: Array<NavItem['group']> = [
  'Overview',
  'Operations',
  'Work',
  'Intelligence',
  'System',
];
