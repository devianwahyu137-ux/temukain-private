export type Role = 'owner' | 'ibu' | 'kasir' | 'operator'; // 'operator' kept for legacy backup compat

export type ItemKind = 'kain' | 'baju';
export type ItemStatus = 'Ready' | 'Reserved' | 'Sold' | 'Defect';
export type Channel = 'CFD' | 'Workshop' | 'WA';
export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer';
export type AccountCode = 'KAS_FISIK' | 'BANK' | 'QRIS_CLEARING';

export type MovementType =
  | 'opening'
  | 'purchase'
  | 'sale'
  | 'reserve'
  | 'release'
  | 'defect'
  | 'adjustment'
  | 'void_reversal';

export type OrderStatus =
  | 'Draft'
  | 'Antrean'
  | 'Dalam pengerjaan'
  | 'Fitting'
  | 'Siap diambil'
  | 'Tertunda'
  | 'Selesai'
  | 'Dibatalkan';

export type TailoringModel = 'hem' | 'blus' | 'tunik' | 'gamis' | 'custom';

export interface InventoryItem {
  sku: string;
  name: string;
  categoryPrefix: string;
  kind: ItemKind;
  batchCode: string;
  motif: string;
  color?: string;
  material?: string;
  dimensions: string;
  processType: string;
  location: string;
  photoDataUrl?: string;
  hpp: number;
  price: number;
  minimumPrice: number;
  status: ItemStatus;
  supplierId: string;
  receivedDate: string;
  note: string;
  pricingGroup?: string;
  bundleEligible?: boolean;
  economyEligible?: boolean;
  priceVersion?: 'v2' | 'v3';
  priceHistory?: Array<{
    oldPrice: number;
    newPrice: number;
    oldMin: number;
    newMin: number;
    changedAt: string;
    approvedBy: string;
  }>;
}

export interface InventoryMovement {
  id: string;
  sku: string;
  movementType: MovementType;
  fromStatus: ItemStatus | null;
  toStatus: ItemStatus;
  reason: string;
  referenceId?: string;
  occurredAt: string;
}

export interface SaleLine {
  sku: string;
  name: string;
  kind: ItemKind;
  unitPrice: number;
  discount: number;
  netPrice: number;
  hppSnapshot: number;
  promoId?: string;
  promotionSnapshot?: string;
}

export interface SaleReturnLine {
  sku: string;
  condition: 'layak_jual' | 'cacat';
  refundAmount: number;
  hppRestored: number;
}

export interface SaleReturnRecord {
  id: string;
  idempotencyKey: string;
  reason: string;
  actor: string;
  accountCode: AccountCode;
  lines: SaleReturnLine[];
  totalRefund: number;
  occurredAt: string;
  escalationNote?: string;
}

export interface Sale {
  id: string;
  receiptNo: string;
  idempotencyKey: string;
  channel: Channel;
  cfdSessionId?: string;
  customerName: string;
  lines: SaleLine[];
  bundlePairs?: Array<[string, string]>;
  subtotal: number;
  discountTotal: number;
  total: number;
  totalHpp: number;
  paymentMethod: PaymentMethod;
  cashTendered: number | null;
  cashChange: number | null;
  qrisRef: string | null;
  qrisVerified: boolean;
  status: 'Completed' | 'PartialRefund' | 'Voided';
  voidReason?: string;
  refundedAmount?: number;
  returnedSkus?: string[];
  returns?: SaleReturnRecord[];
  soldAt: string;
}

export interface OrderPayment {
  id: string;
  amount: number;
  method: PaymentMethod;
  qrisRef?: string;
  paidAt: string;
}

export interface TailoringOrder {
  id: string;
  orderNo: string;
  isServiceOnly: boolean;
  sku: string | null;
  customerName: string;
  model: TailoringModel;
  fabricPrice: number;
  tailoringRate: number;
  extraCost: number;
  discount: number;
  total: number;
  hppSnapshot: number;
  estimatedProdCost: number;
  actualProdCost: number;
  initialNonRecoverableCost: number;
  minimumDp: number;
  paidAmount: number;
  payments: OrderPayment[];
  fabricCheckedByIbu: boolean;
  customerApproved?: boolean;
  dueDate: string;
  fittingDate: string;
  status: OrderStatus;
  assignee?: string;
  measurements: string;
  measurementDetails?: Record<string, string>;
  modelPhotoDataUrl?: string;
  statusHistory?: Array<{
    from: OrderStatus;
    to: OrderStatus;
    reason: string;
    changedAt: string;
    actor: string;
  }>;
  notes: string;
  voucherCode?: string;
  createdAt: string;
  completedAt?: string;
}

export type LedgerEntryType =
  | 'opening_balance'
  | 'sale_receipt'
  | 'order_deposit'
  | 'order_settlement'
  | 'expense'
  | 'transfer'
  | 'owner_capital'
  | 'owner_drawing'
  | 'purchase_payment'
  | 'refund'
  | 'qris_settlement';

export interface LedgerEntry {
  id: string;
  entryType: LedgerEntryType;
  accountCode: AccountCode;
  direction: 'in' | 'out';
  amount: number;
  channel: Channel | 'Umum';
  lineOfBusiness: 'Kain' | 'Jahit' | 'Umum';
  description: string;
  referenceId?: string;
  isOperatingCashflow: boolean;
  occurredAt: string;
}

export type ExpenseCategory =
  | 'CFD'
  | 'Survei'
  | 'Operasional'
  | 'Kemasan'
  | 'Pembayaran Fee'
  | 'Lainnya';

export interface Expense {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  accountCode: AccountCode;
  channel: Channel;
  occurredAt: string;
}

export interface CashClosing {
  id: string;
  closingDate: string;
  openingCash: number;
  expectedCash: number;
  actualCash: number;
  variance: number;
  status: 'Closed' | 'Reopened';
  notes: string;
  closedAt: string;
}

export interface Voucher {
  id: string;
  code: string;
  discountAmount: number;
  sourceSaleId: string;
  sourceSku: string;
  status: 'active' | 'redeemed' | 'expired' | 'void';
  issuedBy?: string;
  expiresAt: string;
  redeemedOrderId?: string;
  redeemedAt?: string;
  createdAt: string;
}

export interface TrafficEvent {
  id: string;
  metric: 'pass' | 'stop' | 'ask' | 'unique_buyer';
  delta: 1 | -1;
  occurredAt: string;
}

export type NonBuyerReason =
  | 'harga'
  | 'motif'
  | 'ukuran'
  | 'kualitas'
  | 'belum_butuh'
  | 'lain';

export interface CfdObservation {
  id: string;
  reason: NonBuyerReason;
  requestedMotif: string;
  requestedColor?: string;
  requestedSize?: string;
  note: string;
  createdAt: string;
}

export interface CfdSession {
  id: string;
  sessionDate: string;
  location: string;
  isLaunching: boolean;
  status: 'Open' | 'Closed';
  passCount: number;
  stopCount: number;
  askCount: number;
  uniqueBuyerCount: number;
  prepTime?: string;
  samplingStartTime?: string;
  samplingEndTime?: string;
  isSamplingMode?: boolean;
  samplingNote: string;
  events: TrafficEvent[];
  observations: CfdObservation[];
  openedAt: string;
  closedAt?: string;
}

export interface Supplier {
  id: string;
  name: string;
  location: string;
  contact: string;
  moq: number | null;
  leadTimeDays: number | null;
  scoreQuality: number | null;
  scorePrice: number | null;
  scoreMoq: number | null;
  scoreConsistency: number | null;
  scoreReturn: number | null;
  scoreResponse: number | null;
  redFlags: string;
  notes: string;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  status: 'Draft' | 'Ordered' | 'Partial' | 'Received' | 'Cancelled';
  itemsSummary: string;
  qty: number;
  receivedQty?: number;
  defectQty?: number;
  subtotal: number;
  shippingCost: number;
  surveyCost: number;
  paidAmount: number;
  paymentKeys?: string[];
  receiptKeys?: string[];
  notes: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  waConsent: boolean; // promo/follow-up consent (legacy compat)
  orderUpdatesConsent?: boolean;
  optedOut: boolean;
  preferences: string;
  targetPrice: number | null;
  followUpDate: string;
  notes: string;
  createdAt: string;
}

export interface Settings {
  businessName: string | null;
  address: string | null;
  waNumber: string | null;
  instagramHandle?: string | null;
  accountingScope?: 'temu_kain' | 'gabungan_opsional';
  openingCash: number | null;
  openingBank?: number | null;
  sourcingBudget: number | null;
  sourcingReserve: number | null;
  standSize: string | null;
  maxDiscountPerItem: number;
  dpPercent: number;
  voucherEnabled?: boolean;
  voucherNominal?: number | null;
  voucherValidityDays: number;
  tailoringQuotaWeekly: number | null;
  rateHem: number | null;
  rateBlus: number | null;
  rateTunik: number | null;
  rateGamis: number | null;
  rateFuring: number | null;
  estProductionCost: number | null;
  estInitialCost: number | null;
  packagingCost: number;
  cfdRoutineFixedCost: number;
  cfdLaunchingPropCost: number;
  qrisMdrBps: number;
  cfdTargetStopRatePct: number;
  cfdTargetConversionPct: number;
  publicConfig?: {
    waVerified: boolean;
    instagramVerified: boolean;
    facebookUrl: string;
    facebookVerified: boolean;
    tiktokUrl: string;
    tiktokVerified: boolean;
    mapsUrl: string;
    mapsVerified: boolean;
    websiteUrl: string;
    websiteVerified: boolean;
    cfdTitle: string;
    cfdDateText: string;
    cfdTimeText: string;
    cfdEndAtIso: string;
    cfdLocation: string;
  };
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
  createdAt: string;
}

export interface AppState {
  version: number;
  role: Role;
  settings: Settings;
  inventory: InventoryItem[];
  movements: InventoryMovement[];
  sales: Sale[];
  orders: TailoringOrder[];
  expenses: Expense[];
  ledger: LedgerEntry[];
  cashClosings: CashClosing[];
  vouchers: Voucher[];
  cfdSessions: CfdSession[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  customers: Customer[];
  checks: Record<string, boolean>;
  auditLogs: AuditLog[];
}
