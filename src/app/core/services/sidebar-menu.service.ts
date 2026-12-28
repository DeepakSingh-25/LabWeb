import { Injectable } from '@angular/core';
import { SidebarMenu, UserRole } from '../models/lims.models';
import { PermissionService } from './permission.service';

@Injectable({ providedIn: 'root' })
export class SidebarMenuService {
  private readonly allItems: SidebarMenu[] = [
    {
      title: 'Dashboard',
      icon: 'fa-solid fa-gauge-high',
      colorClass: 'dashboard',
      route: '/dashboard',
      basePath: '/dashboard'
    },
    {
      title: 'Patient Management',
      icon: 'fa-solid fa-hospital-user',
      colorClass: 'patients',
      basePath: '/patients',
      roles: [UserRole.LabAdmin, UserRole.Receptionist, UserRole.LabTechnician, UserRole.Pathologist],
      children: [
        { title: 'Patient List', icon: 'fa-solid fa-users', route: '/patients/list' },
        { title: 'Patient History', icon: 'fa-solid fa-clock-rotate-left', route: '/patients/history' }
      ]
    },
    {
      title: 'Test Management',
      icon: 'fa-solid fa-flask-vial',
      colorClass: 'tests',
      basePath: '/tests',
      roles: [UserRole.LabAdmin, UserRole.Pathologist, UserRole.LabTechnician],
      children: [
        { title: 'Test Categories', icon: 'fa-solid fa-layer-group', route: '/tests/categories' },
        { title: 'Test Master', icon: 'fa-solid fa-vial', route: '/tests/master' },
        { title: 'Test Parameters', icon: 'fa-solid fa-sliders', route: '/tests/parameters' },
        { title: 'Reference Ranges', icon: 'fa-solid fa-ruler-horizontal', route: '/tests/reference-ranges' }
      ]
    },
    {
      title: 'Package Management',
      icon: 'fa-solid fa-box-open',
      colorClass: 'packages',
      basePath: '/packages',
      roles: [UserRole.LabAdmin, UserRole.Receptionist],
      children: [
        { title: 'Package List', icon: 'fa-solid fa-list', route: '/packages/list' }
      ]
    },
    {
      title: 'Booking Management',
      icon: 'fa-solid fa-calendar-check',
      colorClass: 'bookings',
      basePath: '/bookings',
      roles: [UserRole.LabAdmin, UserRole.Receptionist, UserRole.Accountant],
      children: [
        { title: 'Booking List', icon: 'fa-solid fa-list-check', route: '/bookings/list' },
        { title: 'Pending Bookings', icon: 'fa-solid fa-hourglass-half', route: '/bookings/pending' }
      ]
    },
    {
      title: 'Sample Management',
      icon: 'fa-solid fa-vials',
      colorClass: 'samples',
      basePath: '/samples',
      roles: [UserRole.LabAdmin, UserRole.Receptionist, UserRole.LabTechnician],
      children: [
        { title: 'Sample Collection', icon: 'fa-solid fa-syringe', route: '/samples/collection' },
        { title: 'Sample Tracking', icon: 'fa-solid fa-route', route: '/samples/tracking' },
        { title: 'Sample Rejection', icon: 'fa-solid fa-circle-xmark', route: '/samples/rejection' },
        { title: 'Barcode Printing', icon: 'fa-solid fa-barcode', route: '/samples/barcode' }
      ]
    },
    {
      title: 'Laboratory Management',
      icon: 'fa-solid fa-microscope',
      colorClass: 'laboratory',
      basePath: '/laboratory',
      roles: [UserRole.LabAdmin, UserRole.LabTechnician, UserRole.Pathologist],
      children: [
        { title: 'Test Worklist', icon: 'fa-solid fa-clipboard-list', route: '/laboratory/worklist' },
        { title: 'Result Entry', icon: 'fa-solid fa-pen-to-square', route: '/laboratory/result-entry' },
        { title: 'Result Verification', icon: 'fa-solid fa-user-check', route: '/laboratory/verification' },
        { title: 'Retest Management', icon: 'fa-solid fa-rotate-right', route: '/laboratory/retest' }
      ]
    },
    {
      title: 'Report Management',
      icon: 'fa-solid fa-file-medical',
      colorClass: 'reports',
      basePath: '/reports',
      roles: [UserRole.LabAdmin, UserRole.Receptionist, UserRole.LabTechnician, UserRole.Pathologist],
      children: [
        { title: 'Report List', icon: 'fa-solid fa-folder-open', route: '/reports/list' },
        { title: 'Pending Reports', icon: 'fa-solid fa-clock', route: '/reports/pending' },
        { title: 'Approved Reports', icon: 'fa-solid fa-file-circle-check', route: '/reports/approved' },
        { title: 'Report Templates', icon: 'fa-solid fa-file-code', route: '/reports/templates', roles: [UserRole.LabAdmin] }
      ]
    },
    {
      title: 'Billing Management',
      icon: 'fa-solid fa-file-invoice-dollar',
      colorClass: 'billing',
      basePath: '/billing',
      roles: [UserRole.LabAdmin, UserRole.Receptionist, UserRole.Accountant],
      children: [
        { title: 'Invoices', icon: 'fa-solid fa-receipt', route: '/billing/invoices' },
        { title: 'Payments', icon: 'fa-solid fa-credit-card', route: '/billing/payments' },
        { title: 'Outstanding Payments', icon: 'fa-solid fa-scale-unbalanced', route: '/billing/outstanding' },
        { title: 'Refunds', icon: 'fa-solid fa-money-bill-transfer', route: '/billing/refunds' }
      ]
    },
    {
      title: 'Doctor Management',
      icon: 'fa-solid fa-user-doctor',
      colorClass: 'doctors',
      basePath: '/doctors',
      roles: [UserRole.LabAdmin, UserRole.Receptionist, UserRole.Pathologist],
      children: [
        { title: 'Doctor List', icon: 'fa-solid fa-stethoscope', route: '/doctors/list' },
        { title: 'Referrals', icon: 'fa-solid fa-share-nodes', route: '/doctors/referrals' }
      ]
    },
    {
      title: 'Inventory Management',
      icon: 'fa-solid fa-boxes-stacked',
      colorClass: 'inventory',
      basePath: '/inventory',
      roles: [UserRole.LabAdmin, UserRole.InventoryManager],
      children: [
        { title: 'Items', icon: 'fa-solid fa-cube', route: '/inventory/items' },
        { title: 'Suppliers', icon: 'fa-solid fa-truck-field', route: '/inventory/suppliers' },
        { title: 'Stock Management', icon: 'fa-solid fa-warehouse', route: '/inventory/stock' },
        { title: 'Purchase Orders', icon: 'fa-solid fa-cart-shopping', route: '/inventory/purchase-orders' },
        { title: 'Expiry Tracking', icon: 'fa-solid fa-calendar-xmark', route: '/inventory/expiry' }
      ]
    },
    {
      title: 'Staff Management',
      icon: 'fa-solid fa-users-gear',
      colorClass: 'staff',
      basePath: '/staff',
      roles: [UserRole.LabAdmin],
      children: [
        { title: 'Staff List', icon: 'fa-solid fa-id-badge', route: '/staff/list' },
        { title: 'Roles & Permissions', icon: 'fa-solid fa-shield-halved', route: '/staff/roles' }
      ]
    },
    {
      title: 'Reports & Analytics',
      icon: 'fa-solid fa-chart-column',
      colorClass: 'analytics',
      basePath: '/analytics',
      roles: [UserRole.LabAdmin, UserRole.Accountant, UserRole.InventoryManager],
      children: [
        { title: 'Revenue Reports', icon: 'fa-solid fa-indian-rupee-sign', route: '/analytics/revenue', roles: [UserRole.LabAdmin, UserRole.Accountant] },
        { title: 'Patient Reports', icon: 'fa-solid fa-user-check', route: '/analytics/patients', roles: [UserRole.LabAdmin, UserRole.Accountant] },
        { title: 'Test Reports', icon: 'fa-solid fa-flask', route: '/analytics/tests', roles: [UserRole.LabAdmin, UserRole.Accountant] },
        { title: 'Inventory Reports', icon: 'fa-solid fa-box-archive', route: '/analytics/inventory', roles: [UserRole.LabAdmin, UserRole.InventoryManager] }
      ]
    },
    {
      title: 'Settings',
      icon: 'fa-solid fa-gear',
      colorClass: 'settings',
      basePath: '/settings',
      roles: [UserRole.LabAdmin],
      children: [
        { title: 'Laboratory Profile', icon: 'fa-solid fa-building', route: '/settings/profile' },
        { title: 'General Settings', icon: 'fa-solid fa-sliders', route: '/settings/general' },
        { title: 'Notification Settings', icon: 'fa-solid fa-bell', route: '/settings/notifications' },
        { title: 'Report Configuration', icon: 'fa-solid fa-file-signature', route: '/settings/report-config' },
        { title: 'Audit Logs', icon: 'fa-solid fa-shield-cat', route: '/settings/audit-logs' }
      ]
    }
  ];

  constructor(private readonly permissions: PermissionService) {}

  /** May the signed-in user open this address? Same rules as the menu, so the two can't disagree. */
  canOpen(url: string): boolean {
    const path = url.split(/[?#]/)[0];
    const section = this.allItems.find(item => path === item.basePath || path.startsWith(`${item.basePath}/`));
    if (!section) return false;
    const page = section.children?.find(item => item.route === path);
    return this.permissions.hasAnyRole(section.roles) && this.permissions.hasAnyRole(page?.roles);
  }

  /** Which modules each role can open: 'all', or the names of the pages when it is only some of them. */
  access(roles: UserRole[]): { title: string; open: Record<string, string> }[] {
    const allows = (allowed: UserRole[] | undefined, role: UserRole) => !allowed?.length || allowed.includes(role);
    return this.allItems.map(section => ({
      title: section.title,
      open: Object.fromEntries(roles.map(role => {
        if (!allows(section.roles, role)) return [role, ''];
        const pages = (section.children ?? []).filter(page => allows(page.roles, role));
        return [role, pages.length === (section.children ?? []).length ? 'all' : pages.map(page => page.title).join(', ')];
      }))
    }));
  }

  getMenu(): SidebarMenu[] {
    return this.allItems
      .filter(section => this.permissions.hasAnyRole(section.roles))
      .map(section => ({
        ...section,
        children: section.children?.filter(item => this.permissions.hasAnyRole(item.roles))
      }));
  }
}
