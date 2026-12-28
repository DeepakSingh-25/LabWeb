/** Same text as Roles in the API (Lab.Domain/Constants/Constants.cs); shown to the user as is. */
export enum UserRole {
  LabAdmin = 'Owner / Admin',
  Receptionist = 'Receptionist',
  LabTechnician = 'Lab Technician',
  Pathologist = 'Pathologist',
  Accountant = 'Accountant',
  InventoryManager = 'Inventory Manager'
}

export interface ApiResponse<T> {
  response: T | null;
  code: number;
  description?: string;
  error?: string | null;
}

export interface MeUser {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  mobileNo?: string | null;
  role: string;
  onboardingCompleted: boolean;
  companyId?: string | null;
  companyName?: string | null;
  labin?: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SidebarMenuItem {
  title: string;
  icon: string;
  route: string;
  roles?: UserRole[];
}

export interface SidebarMenu {
  title: string;
  icon: string;
  colorClass: string;
  route?: string;
  basePath?: string;
  roles?: UserRole[];
  children?: SidebarMenuItem[];
}

export interface KpiMetric {
  label: string;
  value: string | number;
  icon: string;
  tone: 'primary' | 'teal' | 'success' | 'warning' | 'danger' | 'info';
  trendLabel?: string;
}

export interface DashboardSummary {
  totalPatients: number | null;
  todayPatients: number | null;
  todayBookings: number | null;
  pendingSamples: number | null;
  testsInProgress: number | null;
  pendingReports: number | null;
  completedReports: number | null;
  todayRevenue: number | null;
  dailyPatients: { labels: string[]; values: number[] };
  monthlyRevenue: { labels: string[]; values: number[] };
  testCategoryDistribution: { labels: string[]; values: number[] };
  bookingStatusDistribution: { labels: string[]; values: number[] };
  recentBookings: DashboardTableRow[];
  pendingSampleCollections: DashboardTableRow[];
  pendingTestResults: DashboardTableRow[];
  recentReports: DashboardTableRow[];
}

export interface DashboardTableRow {
  id: string;
  primary: string;
  secondary: string;
  meta: string;
  status: string;
  tone: 'primary' | 'teal' | 'success' | 'warning' | 'danger' | 'info';
}

export interface ToastMessage {
  id: number;
  type: 'success' | 'warning' | 'danger' | 'info';
  title: string;
  message: string;
}
