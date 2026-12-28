import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: false,
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  private readonly themeStorageKey = 'lims_theme';

  collapsed = false;
  mobileOpen = false;
  theme: 'light' | 'dark' = 'light';
  isAuthRoute = true;

  constructor(private readonly router: Router) {}

  ngOnInit(): void {
    this.isAuthRoute = this.router.url.startsWith('/auth');
    this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(event => {
      this.isAuthRoute = (event as NavigationEnd).urlAfterRedirects.startsWith('/auth');
    });
    // Clear any stale dark-mode value from the previous template so default is always white/light
    let saved: string | null = null;
    try {
      localStorage.removeItem('theme');
      saved = localStorage.getItem(this.themeStorageKey);
    } catch { }
    this.applyTheme(saved === 'dark' ? 'dark' : 'light', false);
  }

  toggleSidebar(): void {
    if (window.innerWidth < 1200) {
      this.mobileOpen = !this.mobileOpen;
    } else {
      this.collapsed = !this.collapsed;
    }
  }

  toggleTheme(): void {
    this.applyTheme(this.theme === 'dark' ? 'light' : 'dark');
  }

  private applyTheme(theme: 'light' | 'dark', persist = true): void {
    this.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    document.documentElement.style.setProperty('--chart-lable-color', theme === 'light' ? '#243247' : '#E2E8F0');
    document.documentElement.style.setProperty('--chart-value-color', theme === 'light' ? '#718096' : '#CBD5E1');
    if (persist) {
      try { localStorage.setItem(this.themeStorageKey, theme); } catch { }
    }
  }
}
