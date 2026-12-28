import { ChangeDetectionStrategy, Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { MeUser } from '../../core/models/lims.models';
import { PermissionService } from '../../core/services/permission.service';
import { SidebarMenuService } from '../../core/services/sidebar-menu.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-header',
  standalone: false,
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.component.css'
})
export class HeaderComponent {
  @Input() theme: 'light' | 'dark' = 'light';
  @Input() collapsed = false;
  @Output() toggleSidebar = new EventEmitter<void>();
  @Output() toggleTheme = new EventEmitter<void>();

  profileOpen = false;
  loggingOut = false;

  constructor(
    private readonly permissions: PermissionService,
    private readonly menu: SidebarMenuService,
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly toast: ToastService
  ) {}

  get activeRoleLabel(): string {
    return this.permissions.getRole();
  }

  get user(): MeUser | null {
    return this.auth.currentUser;
  }

  canOpen(url: string): boolean {
    return this.menu.canOpen(url);
  }

  toggleProfile(event: Event): void {
    event.stopPropagation();
    this.profileOpen = !this.profileOpen;
  }

  logout(): void {
    if (this.loggingOut) return;
    this.loggingOut = true;
    this.auth.logout().subscribe({
      next: () => {
        this.loggingOut = false;
        this.profileOpen = false;
        this.router.navigateByUrl('/auth/login', { replaceUrl: true });
      },
      // Only the server can clear the session cookie, so don't show the login page as if it had worked
      error: () => {
        this.loggingOut = false;
        this.toast.error('You are still signed in. Check your connection, then try again.', 'Could not log out');
      }
    });
  }

  @HostListener('document:click')
  closeProfile(): void {
    this.profileOpen = false;
  }
}
