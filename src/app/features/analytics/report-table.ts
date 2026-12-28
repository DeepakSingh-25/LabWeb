/** One column of an analytics table. */
export interface Column {
  key: string;
  label: string;
  /** text unless said otherwise. A period is a day, or a whole month when the report is by month. */
  kind?: 'money' | 'number' | 'date' | 'period' | 'hours';
  /** Adds the column up in the last row. */
  total?: boolean;
}

export type Row = Record<string, string | number | boolean | null>;

export interface ReportPage {
  title: string;
  section: string;
  subtitle: string;
  /** Address of the figures in the API. */
  path: string;
  icon: string;
  /** The figures can be put together by month. */
  byMonth?: boolean;
  columns: Column[];
  empty: string;
  /** Read under the table. */
  note?: string;
  /** Rows that need attention. */
  warn?: (row: Row) => string[];
}

export const REPORTS: Record<string, ReportPage> = {
  revenue: {
    title: 'Revenue Reports', section: 'Reports & Analytics', subtitle: 'What was billed and what came in.', path: 'analytics/revenue', icon: 'fa-solid fa-indian-rupee-sign', byMonth: true,
    columns: [
      { key: 'period', label: 'Period', kind: 'period' }, { key: 'bookings', label: 'Bookings', kind: 'number', total: true },
      { key: 'gross', label: 'Tests', kind: 'money', total: true }, { key: 'discount', label: 'Discount', kind: 'money', total: true },
      { key: 'net', label: 'Billed', kind: 'money', total: true }, { key: 'collected', label: 'Collected', kind: 'money', total: true },
      { key: 'due', label: 'Still due', kind: 'money', total: true }
    ],
    empty: 'No bookings or payments in these days.',
    note: 'Billed counts on the day of the booking, with tax. Collected counts on the day the money came in, less refunds.'
  },
  patients: {
    title: 'Patient Reports', section: 'Reports & Analytics', subtitle: 'New and returning patients.', path: 'analytics/patients', icon: 'fa-solid fa-user-check', byMonth: true,
    columns: [
      { key: 'period', label: 'Period', kind: 'period' }, { key: 'newPatients', label: 'New patients', kind: 'number', total: true },
      { key: 'repeatPatients', label: 'Returning', kind: 'number' }, { key: 'visits', label: 'Bookings', kind: 'number', total: true },
      { key: 'referred', label: 'Sent by a doctor', kind: 'number', total: true }
    ],
    empty: 'No bookings in these days.'
  },
  tests: {
    title: 'Test Reports', section: 'Reports & Analytics', subtitle: 'How often each test is done, and how long it takes.', path: 'analytics/tests', icon: 'fa-solid fa-flask',
    columns: [
      { key: 'name', label: 'Test' }, { key: 'code', label: 'Code' }, { key: 'category', label: 'Category' },
      { key: 'completed', label: 'Completed', kind: 'number', total: true }, { key: 'pending', label: 'Pending', kind: 'number', total: true },
      { key: 'averageHours', label: 'Average time', kind: 'hours' }
    ],
    empty: 'No tests were booked in these days.', note: 'The time runs from the sample to the approved report.'
  },
  inventory: {
    title: 'Inventory Reports', section: 'Reports & Analytics', subtitle: 'What came in, what was used and what is left.', path: 'analytics/inventory', icon: 'fa-solid fa-box-archive',
    columns: [
      { key: 'name', label: 'Item' }, { key: 'code', label: 'Code' }, { key: 'unit', label: 'Unit' }, { key: 'opening', label: 'Opening', kind: 'number' },
      { key: 'in', label: 'In', kind: 'number' }, { key: 'out', label: 'Out', kind: 'number' }, { key: 'closing', label: 'Closing', kind: 'number' },
      { key: 'value', label: 'Value', kind: 'money', total: true }
    ],
    empty: 'There are no inventory items yet.', note: 'The value uses the last price paid. It is empty for items without a price.',
    warn: row => [row['isLow'] ? 'Low stock' : '', row['expiring'] ? 'Expires soon' : ''].filter(Boolean)
  },
  referrals: {
    title: 'Referrals', section: 'Doctor Management', subtitle: 'Which doctors send patients, and how many.', path: 'analytics/referrals', icon: 'fa-solid fa-share-nodes',
    columns: [
      { key: 'doctorName', label: 'Doctor' }, { key: 'hospital', label: 'Hospital or clinic' }, { key: 'bookings', label: 'Bookings', kind: 'number', total: true },
      { key: 'revenue', label: 'Billed', kind: 'money', total: true }, { key: 'lastBooking', label: 'Last booking', kind: 'date' }
    ],
    empty: 'No bookings with a referring doctor in these days.'
  }
};

/** Rows as a CSV file for Excel. Texts that Excel would take for a formula get an apostrophe in front. */
export function toCsv(columns: Column[], rows: Row[]): string {
  const cell = (value: unknown): string => {
    const text = value === null || value === undefined ? '' : String(value);
    const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [columns.map(column => cell(column.label)), ...rows.map(row => columns.map(column => cell(row[column.key])))]
    .map(line => line.join(',')).join('\r\n');
}
