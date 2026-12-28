import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import ApexCharts, { ApexOptions } from 'apexcharts';
import { DashboardSummary, DashboardTableRow } from '../../core/models/lims.models';
import { SidebarMenuService } from '../../core/services/sidebar-menu.service';
import { DashboardService } from './dashboard.service';
import { DonutPart, DonutTone } from './donut-chart.component';

interface Series { labels: string[]; values: number[]; }
interface Figure { label: string; value: string; }
interface FlowStep extends Figure { note: string; route: string; }
interface DashboardList {
  title: string;
  route: string;
  linkLabel: string;
  columns: string[];
  rows: DashboardTableRow[];
  empty: string;
}

/** Shown, and labelled "Sample data", only while the dashboard API is switched off. */
const SAMPLE = {
  daily: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], values: [42, 56, 48, 71, 64, 83, 59] },
  revenue: {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    values: [145, 168, 152, 189, 210, 198, 224, 238, 215, 248, 262, 285]
  },
  categories: { labels: ['Pathology', 'Biochemistry', 'Hematology', 'Microbiology', 'Imaging'], values: [408, 312, 240, 144, 96] },
  bookings: { labels: ['Completed', 'Confirmed', 'Pending', 'Cancelled'], values: [216, 96, 64, 24] }
};

/** Cancelled is slate, not red: it touches Completed in the ring, and red beside green looks the same to colour-blind readers. */
const BOOKING_TONES: Record<string, DonutTone> = { completed: 'green', confirmed: 'blue', 'in progress': 'blue', pending: 'amber', cancelled: 'slate' };
/** Fixed order, checked for colour-blind separation. Anything past these is added up as "Other". */
const CATEGORY_TONES: DonutTone[] = ['blue', 'amber', 'green', 'violet', 'magenta'];

/** Up to this many columns each carry their own value; beyond it a y-axis takes over. */
const MAX_LABELLED_COLUMNS = 10;

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('dailyPatientsChartEl') dailyPatientsChartEl?: ElementRef<HTMLDivElement>;
  @ViewChild('monthlyRevenueChartEl') monthlyRevenueChartEl?: ElementRef<HTMLDivElement>;

  readonly noValue = '—';
  readonly notLoaded = 'Not loaded.';

  fromDate = '';
  toDate = '';
  loading = false;
  loadFailed = false;

  summary: DashboardSummary;
  flow: FlowStep[] = [];
  today: Figure[] = [];
  lists: DashboardList[] = [];
  daily: Series = { labels: [], values: [] };
  revenue: Series = { labels: [], values: [] };
  dailySummary = '';
  revenueSummary = '';
  bookingParts: DonutPart[] = [];
  categoryParts: DonutPart[] = [];

  private charts: ApexCharts[] = [];
  private viewReady = false;
  private themeObserver?: MutationObserver;

  get apiEnabled(): boolean { return this.dashboardService.apiEnabled; }
  /** Never mix the two: with the API on, a chart without data says so instead of showing samples. */
  get usingPreviewCharts(): boolean { return !this.apiEnabled; }

  constructor(
    private readonly dashboardService: DashboardService,
    private readonly menu: SidebarMenuService,
    private readonly changeDetector: ChangeDetectorRef
  ) {
    this.summary = this.dashboardService.emptySummary();
    this.buildView();
  }

  /** Links to pages the role can't open are left out. */
  canOpen(url: string): boolean {
    return this.menu.canOpen(url);
  }

  ngOnInit(): void {
    this.loadDashboard();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderCharts();
    // The charts are drawn with fixed colours, so redraw them when light/dark is switched
    this.themeObserver = new MutationObserver(() => this.renderCharts());
    this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  ngOnDestroy(): void {
    this.themeObserver?.disconnect();
    this.destroyCharts();
  }

  loadDashboard(): void {
    this.loading = true;
    this.loadFailed = false;
    this.dashboardService.getSummary({
      fromDate: this.fromDate || undefined,
      toDate: this.toDate || undefined
    }).subscribe({
      next: summary => this.show(summary),
      error: () => {
        this.loadFailed = true;
        this.show(this.dashboardService.emptySummary());
      }
    });
  }

  resetFilters(): void {
    this.fromDate = '';
    this.toDate = '';
    this.loadDashboard();
  }

  getRowBadgeClass(tone: DashboardTableRow['tone']): string {
    return `lims-tone-${tone}`;
  }

  readonly plain = (value: number): string => value.toLocaleString('en-IN');
  /** The revenue series arrives in thousands of rupees. */
  readonly rupees = (value: number): string => {
    if (!value) return '₹0';
    return value < 100 ? `₹${this.plain(value)}k` : `₹${(value / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })} lakh`;
  };

  private show(summary: DashboardSummary): void {
    this.summary = summary;
    this.loading = false;
    this.buildView();
    if (this.viewReady) {
      // Un-hide the plots first: a chart drawn in a hidden box gets no width
      this.changeDetector.detectChanges();
      this.renderCharts();
    }
  }

  private figure(value: number | null, prefix = ''): string {
    return value === null || value === undefined ? this.noValue : prefix + this.plain(value);
  }

  private buildView(): void {
    const s = this.summary;
    const sample = this.usingPreviewCharts;

    this.flow = [
      { label: 'Awaiting collection', value: this.figure(s.pendingSamples), note: 'Samples to collect', route: '/samples/collection' },
      { label: 'Tests in progress', value: this.figure(s.testsInProgress), note: 'On the lab worklist', route: '/laboratory/worklist' },
      { label: 'Awaiting approval', value: this.figure(s.pendingReports), note: 'Reports to sign off', route: '/reports/pending' },
      { label: 'Completed', value: this.figure(s.completedReports), note: 'Reports approved', route: '/reports/approved' }
    ];
    this.today = [
      { label: 'Bookings', value: this.figure(s.todayBookings) },
      { label: 'New patients', value: this.figure(s.todayPatients) },
      { label: 'Revenue', value: this.figure(s.todayRevenue, '₹') },
      { label: 'All patients to date', value: this.figure(s.totalPatients) }
    ];

    this.daily = sample ? SAMPLE.daily : s.dailyPatients;
    this.revenue = sample ? SAMPLE.revenue : s.monthlyRevenue;
    this.dailySummary = this.describeDaily(this.daily);
    this.revenueSummary = this.describeRevenue(this.revenue);
    this.bookingParts = this.toBookingParts(sample ? SAMPLE.bookings : s.bookingStatusDistribution);
    this.categoryParts = this.toCategoryParts(sample ? SAMPLE.categories : s.testCategoryDistribution);

    this.lists = [
      {
        title: 'Recent bookings', route: '/bookings/list', linkLabel: 'All bookings',
        columns: ['Booking', 'Patient', 'Date and tests', 'Status'], rows: s.recentBookings,
        empty: 'New bookings will show here as they are made.'
      },
      {
        title: 'Samples to collect', route: '/samples/collection', linkLabel: 'Collect samples',
        columns: ['Sample', 'Patient and test', 'Type', 'Status'], rows: s.pendingSampleCollections,
        empty: 'Orders waiting for collection or home pickup will show here.'
      },
      {
        title: 'Results to enter', route: '/laboratory/worklist', linkLabel: 'Open worklist',
        columns: ['Order', 'Patient and test', 'Priority', 'Status'], rows: s.pendingTestResults,
        empty: 'Tests waiting for a result or a check will show here.'
      },
      {
        title: 'Recent reports', route: '/reports/list', linkLabel: 'All reports',
        columns: ['Report', 'Patient and test', 'Generated', 'Status'], rows: s.recentReports,
        empty: 'Reports will show here once they are generated.'
      }
    ].filter(list => this.canOpen(list.route));
  }

  private describeDaily({ values }: Series): string {
    if (!values.length) return '';
    const total = values.reduce((sum, v) => sum + v, 0);
    const average = Math.round(total / values.length);
    return `${this.plain(total)} patients${average ? `, about ${this.plain(average)} a day` : ''}`;
  }

  private describeRevenue({ labels, values }: Series): string {
    if (!values.length) return '';
    const last = values.length - 1;
    const latest = `${this.rupees(values[last])} in ${labels[last]}`;
    const previous = values[last - 1];
    if (!previous) return latest;
    const change = Math.round(((values[last] - previous) / previous) * 100);
    if (change === 0) return `${latest}, level with ${labels[last - 1]}`;
    return `${latest}, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)}% on ${labels[last - 1]}`;
  }

  /** Empty when every count is zero, so the card says there is nothing instead of drawing an empty ring. */
  private toBookingParts({ labels, values }: Series): DonutPart[] {
    if (!values.some(value => value > 0)) return [];
    return labels.map((label, i) => ({ label, value: values[i], tone: BOOKING_TONES[label.toLowerCase()] ?? 'grey' }));
  }

  private toCategoryParts({ labels, values }: Series): DonutPart[] {
    if (!values.some(value => value > 0)) return [];
    const ranked = labels.map((label, i) => ({ label, value: values[i] })).sort((a, b) => b.value - a.value);
    const parts: DonutPart[] = ranked.slice(0, CATEGORY_TONES.length).map((part, i) => ({ ...part, tone: CATEGORY_TONES[i] }));
    const other = ranked.slice(CATEGORY_TONES.length).reduce((sum, part) => sum + part.value, 0);
    return other ? [...parts, { label: 'Other', value: other, tone: 'grey' }] : parts;
  }

  private destroyCharts(): void {
    this.charts.forEach(chart => {
      try { chart.destroy(); } catch { }
    });
    this.charts = [];
  }

  private draw(target: ElementRef<HTMLDivElement> | undefined, hasData: boolean, options: ApexOptions): void {
    if (!target || !hasData) return;
    const chart = new ApexCharts(target.nativeElement, options);
    chart.render();
    this.charts.push(chart);
  }

  private renderCharts(): void {
    this.destroyCharts();

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const blue = isDark ? '#4C93EA' : '#1264C8';
    const ink = isDark ? '#E2E8F0' : '#1E293B';
    const surface = isDark ? '#1B2431' : '#FFFFFF';
    const line = isDark ? '#2D3A4D' : '#E5EBF3';
    const axisLabel = { colors: isDark ? '#94A3B8' : '#64748B', fontSize: '12px' };
    const animations = { enabled: !matchMedia('(prefers-reduced-motion: reduce)').matches, speed: 400 };
    const valueLabel = { fontSize: '12px', fontWeight: 600, colors: [ink] };
    const xaxis = (labels: string[]): NonNullable<ApexOptions['xaxis']> => ({
      categories: labels,
      labels: { style: axisLabel, hideOverlappingLabels: true },
      axisBorder: { color: line },
      axisTicks: { show: false },
      crosshairs: { stroke: { color: axisLabel.colors, dashArray: 0 } },
      tooltip: { enabled: false }
    });

    // Patients per day: separate counts, so columns from zero
    const labelled = this.daily.values.length <= MAX_LABELLED_COLUMNS;
    this.draw(this.dailyPatientsChartEl, this.daily.values.length > 0, {
      chart: { type: 'bar', height: 250, toolbar: { show: false }, fontFamily: 'inherit', animations },
      series: [{ name: 'Patients', data: this.daily.values }],
      colors: [blue],
      fill: { opacity: 1 },
      plotOptions: { bar: { borderRadius: 4, borderRadiusApplication: 'end', columnWidth: labelled ? '24px' : '60%', dataLabels: { position: 'top' } } },
      dataLabels: { enabled: labelled, offsetY: -20, style: valueLabel, formatter: v => this.plain(Number(v)) },
      xaxis: { ...xaxis(this.daily.labels), crosshairs: { show: false } },
      yaxis: { show: !labelled, min: 0, labels: { style: axisLabel, formatter: v => this.plain(Math.round(v)) } },
      grid: { show: !labelled, borderColor: line, strokeDashArray: 0 },
      legend: { show: false },
      tooltip: { theme: isDark ? 'dark' : 'light' }
    });

    // Monthly revenue: one measure over time, so a line, read from zero
    const last = this.revenue.values.length - 1;
    this.draw(this.monthlyRevenueChartEl, last >= 0, {
      chart: { type: 'area', height: 250, toolbar: { show: false }, zoom: { enabled: false }, fontFamily: 'inherit', animations },
      series: [{ name: 'Revenue', data: this.revenue.values }],
      colors: [blue],
      stroke: { curve: 'straight', width: 2, lineCap: 'round' },
      fill: { type: 'solid', opacity: isDark ? 0.16 : 0.1 },
      markers: {
        size: 0,
        strokeColors: surface,
        strokeWidth: 2,
        hover: { size: 6 },
        discrete: [{ seriesIndex: 0, dataPointIndex: last, fillColor: blue, strokeColor: surface, size: 6 }]
      },
      dataLabels: { enabled: false },
      xaxis: xaxis(this.revenue.labels),
      yaxis: { min: 0, tickAmount: 4, forceNiceScale: true, labels: { minWidth: 56, style: axisLabel, formatter: v => this.rupees(Math.round(v)) } },
      grid: { borderColor: line, strokeDashArray: 0, padding: { right: 16 } },
      legend: { show: false },
      tooltip: { theme: isDark ? 'dark' : 'light', y: { formatter: v => this.rupees(Number(v)) } }
    });
  }
}
