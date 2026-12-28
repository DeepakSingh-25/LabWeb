import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { finalize } from 'rxjs';
import { UserRole } from '../../core/models/lims.models';
import { SidebarMenuService } from '../../core/services/sidebar-menu.service';
import { StaffService } from './staff.service';

/** Which role opens which module. The rules are part of the program, so this page only shows them. */
@Component({
  selector: 'app-roles',
  standalone: false,
  template: `
    <app-breadcrumb title="Roles & Permissions" section="Staff Management" subtitle="What each role can open. Give someone another role in Staff List."></app-breadcrumb>
    <ul class="tiles mb-3">
      <li class="tile" *ngFor="let role of roles">
        <span class="tile-icon" [style.background-color]="'#1264c8'"><i [class]="role.icon" aria-hidden="true"></i></span>
        <div class="tile-text"><h2>{{ role.name }}</h2><span class="code">{{ people(role.name) }}</span></div>
        <p class="muted small mb-0 tile-text is-full">{{ role.does }}</p>
      </li>
    </ul>
    <div class="lims-card table-card">
      <div class="lims-table-wrap" tabindex="0" role="region" aria-label="Modules each role can open">
        <table class="lims-table">
          <thead><tr><th scope="col">Module</th><th scope="col" class="text-center" *ngFor="let role of roles">{{ role.name }}</th></tr></thead>
          <tbody>
            <tr *ngFor="let row of rows">
              <th scope="row" class="fw-semibold">{{ row.title }}</th>
              <td class="text-center" *ngFor="let role of roles">
                <ng-container *ngIf="row.open[role.name] as open"><i class="fa-solid fa-check" style="color: var(--lims-success)" aria-hidden="true"></i><span class="visually-hidden">Yes</span><div *ngIf="open !== 'all'" class="muted small">{{ open }}</div></ng-container>
                <ng-container *ngIf="!row.open[role.name]"><span class="muted" aria-hidden="true">–</span><span class="visually-hidden">No</span></ng-container>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class RolesComponent implements OnInit {
  readonly roles = [
    { name: UserRole.LabAdmin, icon: 'fa-solid fa-user-shield', does: 'Everything, including prices, staff, settings and the audit log.' },
    { name: UserRole.Receptionist, icon: 'fa-solid fa-bell-concierge', does: 'Registers patients, makes bookings, takes samples and payments, hands over reports.' },
    { name: UserRole.LabTechnician, icon: 'fa-solid fa-flask', does: 'Takes and accepts samples, enters results.' },
    { name: UserRole.Pathologist, icon: 'fa-solid fa-microscope', does: 'Verifies results, asks for retests and approves reports.' },
    { name: UserRole.Accountant, icon: 'fa-solid fa-calculator', does: 'Sees bookings and invoices, records payments and refunds, reads the money reports.' },
    { name: UserRole.InventoryManager, icon: 'fa-solid fa-boxes-stacked', does: 'Looks after items, stock, suppliers and purchase orders.' }
  ];
  readonly rows: { title: string; open: Record<string, string> }[];
  private counts: Record<string, number> | null = null;

  constructor(menu: SidebarMenuService, private readonly staff: StaffService, private readonly view: ChangeDetectorRef) {
    this.rows = menu.access(this.roles.map(role => role.name));
  }

  ngOnInit(): void {
    this.staff.roleCounts().pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: counts => { this.counts = counts; },
      // The rest of the page is still right without the numbers
      error: () => undefined
    });
  }

  people(role: string): string {
    if (!this.counts) return '';
    const count = this.counts[role] ?? 0;
    return count === 1 ? '1 active person' : `${count || 'No'} active people`;
  }
}
