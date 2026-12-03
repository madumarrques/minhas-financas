export type TransactionType = 'in' | 'out';

export type PaymentMethod = string;

export type CategoryName = string;

export type PaymentStatus = 'paid' | 'pending';

export interface CustomCategoryConfig {
  name: string;
  color: string; // Hexadecimal (#rrggbb) gerado via RGB
}

export interface CreditCard {
  id: string;
  name: string;
  closingDay: number;
  dueDay: number;
  color: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  desc: string;
  val: number;
  cat: CategoryName | 'Entrada';
  pay?: string;
  payStatus?: PaymentStatus; // 'paid' (padrão) ou 'pending' (ex: fiado / a pagar)
  cardId?: string;
  date: string;
  img?: string;
  bid?: string;
  invoicePayKey?: string;
  gid?: string;
  inst?: { current: number; total: number };
}

export interface Bill {
  id: string;
  desc: string;
  val: number;
  day: number;
  cat: CategoryName;
  paid: Record<string, number>;
}

export interface FinanceState {
  tx: Transaction[];
  bills: Bill[];
  cards?: CreditCard[];
  customCategories?: CustomCategoryConfig[];
  categoryColorOverrides?: Record<string, string>;
  hiddenDefaultCategories?: string[];
  paidInvoices?: Record<string, boolean>; // chave: `${cardId}__${dueYm}`
  customPaymentMethods?: string[];
}

export interface EncryptedVault {
  s: string;
  i: string;
  d: string;
  v?: number;
  updated?: string;
}

export type ActiveTab = 'home' | 'ext' | 'charts' | 'bills';
export type SheetMode = 'out' | 'in' | 'bill';

export interface BillStatus {
  paid: boolean;
  diff: number;
  dd: number;
}
