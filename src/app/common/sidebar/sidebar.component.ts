import { ChangeDetectionStrategy, Component, EventEmitter, HostListener, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { IsActiveMatchOptions, NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { SidebarMenu } from '../../core/models/lims.models';
import { AuthService } from '../../core/services/auth.service';
import { SidebarMenuService } from '../../core/services/sidebar-menu.service';

@Component({
  selector: 'app-sidebar',
  standalone: false,
  templateUrl: './sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './sidebar.component.css'
})
export class SidebarComponent implements OnInit, OnDestroy {
  @Input() collapsed = false;
  @Input() mobileOpen = false;
  @Output() closeMobile = new EventEmitter<void>();

  menu: SidebarMenu[] = [];
  isMobile = false;
  openFlyout: string | null = null;
  hideHoverFlyout = false;

  exactMatch: IsActiveMatchOptions = { paths: 'exact', queryParams: 'exact', matrixParams: 'ignored', fragment: 'ignored' };

  private currentUrl = '';
  private subs = new Subscription();

  constructor(
    private readonly sidebarMenuService: SidebarMenuService,
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.onResize();
    this.currentUrl = this.router.url;
    // On a page reload the menu is drawn before the API has said who the user is
    this.subs.add(this.auth.user$.subscribe(user => this.menu = user ? this.sidebarMenuService.getMenu() : []));
    this.subs.add(
      this.router.events
        .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
        .subscribe(e => this.currentUrl = e.urlAfterRedirects)
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.isMobile = window.innerWidth < 1200;
    if (!this.isMobile) this.openFlyout = null;
  }

  isModuleActive(module: SidebarMenu): boolean {
    return !!module.basePath && this.currentUrl.startsWith(module.basePath);
  }

  toggleFlyout(title: string): void {
    if (!this.isMobile) return;
    this.openFlyout = this.openFlyout === title ? null : title;
  }

  closeAll(): void {
    this.openFlyout = null;
    this.hideHoverFlyout = !this.isMobile;
    this.closeMobile.emit();
  }
}
