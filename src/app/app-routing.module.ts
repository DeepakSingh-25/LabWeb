import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { AuthComponent } from './features/auth/auth.component';

/** Everything behind the login, one module per section of the menu. The parent route below checks the session and the role for all of them. */
const pages: Routes = [
  // Older addresses. The leading slash matters: without it the router drops ?action=new
  { path: 'patients/add', redirectTo: '/patients/list?action=new', pathMatch: 'full' },
  { path: 'packages/create', redirectTo: '/packages/list?action=new', pathMatch: 'full' },
  { path: 'bookings/new', redirectTo: '/bookings/list?action=new', pathMatch: 'full' },

  { path: 'dashboard', loadChildren: () => import('./features/dashboard/dashboard.module').then(m => m.DashboardModule) },
  { path: 'patients', loadChildren: () => import('./features/patients/patients.module').then(m => m.PatientsModule) },
  { path: 'tests', loadChildren: () => import('./features/tests/tests.module').then(m => m.TestsModule) },
  { path: 'packages', loadChildren: () => import('./features/packages/packages.module').then(m => m.PackagesModule) },
  { path: 'bookings', loadChildren: () => import('./features/bookings/bookings.module').then(m => m.BookingsModule) },
  { path: 'samples', loadChildren: () => import('./features/samples/samples.module').then(m => m.SamplesModule) },
  { path: 'laboratory', loadChildren: () => import('./features/laboratory/laboratory.module').then(m => m.LaboratoryModule) },
  { path: 'reports', loadChildren: () => import('./features/reports/reports.module').then(m => m.ReportsModule) },
  { path: 'billing', loadChildren: () => import('./features/billing/billing.module').then(m => m.BillingModule) },
  { path: 'doctors', loadChildren: () => import('./features/doctors/doctors.module').then(m => m.DoctorsModule) },
  { path: 'inventory', loadChildren: () => import('./features/inventory/inventory.module').then(m => m.InventoryModule) },
  { path: 'staff', loadChildren: () => import('./features/staff/staff.module').then(m => m.StaffModule) },
  { path: 'analytics', loadChildren: () => import('./features/analytics/analytics.module').then(m => m.AnalyticsModule) },
  { path: 'settings', loadChildren: () => import('./features/settings/settings.module').then(m => m.SettingsModule) }
];

const routes: Routes = [
  { path: '', redirectTo: 'auth/login', pathMatch: 'full' },
  { path: 'auth/login', component: AuthComponent, data: { mode: 'login' } },
  { path: 'auth/signup', component: AuthComponent, data: { mode: 'signup' } },
  { path: 'auth/forgot', component: AuthComponent, data: { mode: 'forgot' } },
  { path: '', canActivate: [authGuard], canActivateChild: [roleGuard], children: pages },
  { path: '**', redirectTo: 'dashboard' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
