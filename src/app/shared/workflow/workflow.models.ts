/** Shapes and lists as the API's booking, laboratory and report features use them. */
export const BOOKING_STATUSES = ['Pending', 'In progress', 'Completed', 'Cancelled'];
export const PRIORITIES = ['Normal', 'Urgent', 'STAT'];
export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];
export const REJECTION_REASONS = ['Hemolyzed', 'Insufficient Quantity', 'Clotted Sample', 'Unlabeled / Mismatch', 'Leaked Container', 'Other'];

export interface PatientBrief {
  id: string;
  code: string;
  name: string;
  gender: string;
  dateOfBirth: string;
  isDobEstimated: boolean;
  mobileNo: string;
}

export interface BookingItem { testId: string | null; packageId: string | null; code: string; name: string; price: number; }

export interface BookingTest { id: string; code: string; testName: string; sampleType: string; container: string | null; status: string; }

export interface Booking {
  id: string;
  code: string;
  invoiceCode: string;
  bookingDate: string;
  patient: PatientBrief;
  doctorId: string | null;
  doctorName: string | null;
  isHomeCollection: boolean;
  status: string;
  notes: string | null;
  cancelReason: string | null;
  items: BookingItem[];
  tests: BookingTest[];
  grossAmount: number;
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  netAmount: number;
  paidAmount: number;
  balance: number;
  refundable: number;
  /** False once a sample was taken or a test was started. */
  canChangeTests: boolean;
  createdOn: string;
}

export interface BookingInput {
  patientId: string;
  doctorId: string | null;
  bookingDate: string;
  isHomeCollection: boolean;
  notes: string | null;
  testIds: string[];
  packageIds: string[];
  discount: number;
  paidNow: number;
  paymentMethod: string | null;
  paymentReference: string | null;
}

export interface Payment {
  id: string;
  code: string;
  bookingId: string;
  invoiceCode: string;
  patientName: string;
  isRefund: boolean;
  amount: number;
  method: string;
  paidOn: string;
  reference: string | null;
  reason: string | null;
}

export interface Letterhead {
  name: string;
  logo: string | null;
  accreditation: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  gstin: string;
}

export interface Invoice { lab: Letterhead; booking: Booking; payments: Payment[]; note: string | null; }

export interface Sample {
  id: string;
  code: string;
  bookingId: string;
  bookingCode: string;
  patient: PatientBrief;
  sampleType: string;
  container: string | null;
  testNames: string;
  status: string;
  isHomeCollection: boolean;
  collectedOn: string;
  collectedBy: string;
  notes: string | null;
  receivedOn: string | null;
  receivedBy: string | null;
  rejectedOn: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
  rejectRemarks: string | null;
}

export interface WaitingSample {
  bookingId: string;
  bookingCode: string;
  bookingDate: string;
  patient: PatientBrief;
  isHomeCollection: boolean;
  tests: BookingTest[];
}

export interface LabOrder {
  id: string;
  code: string;
  reportCode: string;
  bookingId: string;
  bookingCode: string;
  bookingDate: string;
  patient: PatientBrief;
  doctorName: string | null;
  testCode: string;
  testName: string;
  sampleType: string;
  sampleCode: string | null;
  collectedOn: string | null;
  dueOn: string | null;
  status: string;
  priority: string;
  technicianId: string | null;
  technicianName: string | null;
  attempt: number;
  reportVersion: number;
  isCritical: boolean;
  enteredBy: string | null;
  enteredOn: string | null;
  verifiedBy: string | null;
  verifiedOn: string | null;
  approvedBy: string | null;
  approvedOn: string | null;
}

export interface ResultLine {
  parameterId: string | null;
  name: string;
  unit: string | null;
  value: string | null;
  flag: string | null;
  rangeText: string | null;
}

export interface LabOrderDetail {
  order: LabOrder;
  lines: ResultLine[];
  remarks: string | null;
  verifierRemarks: string | null;
  retestReason: string | null;
  past: { attempt: number; retestReason: string | null; results: ResultLine[] }[];
}

export interface Retest {
  id: string;
  orderCode: string;
  bookingCode: string;
  patientName: string;
  testName: string;
  attempt: number;
  reason: string;
  requestedBy: string;
  requestedOn: string;
  status: string;
}

export interface ReportTemplate {
  id: string;
  name: string;
  /** Null: for every category without a template of its own. */
  categoryId: string | null;
  categoryName: string | null;
  pageSize: string;
  headerText: string | null;
  footerText: string | null;
  showLogo: boolean;
  showSignature: boolean;
  signatureText: string | null;
  isActive: boolean;
}

export interface ReportTest {
  id: string;
  reportCode: string;
  testName: string;
  version: number;
  sampleType: string;
  sampleCode: string | null;
  collectedOn: string | null;
  remarks: string | null;
  approvedBy: string | null;
  approvedOn: string | null;
  results: ResultLine[];
}

export interface Report {
  lab: Letterhead;
  bookingCode: string;
  bookingDate: string;
  patient: PatientBrief;
  doctorName: string | null;
  showRanges: boolean;
  highlightAbnormal: boolean;
  note: string | null;
  pages: { template: ReportTemplate | null; tests: ReportTest[] }[];
}
