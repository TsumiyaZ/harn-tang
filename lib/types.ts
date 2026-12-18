export type MemberTone =
  | "blue"
  | "green"
  | "amber"
  | "rose"
  | "violet"
  | "slate"
  | "teal";

export interface Member {
  id: string;
  name: string;
  initial: string;
  tone: MemberTone;
  email?: string;
  picture?: string;
  payment?: PaymentProfile;
}

export interface Group {
  id: string;
  name: string;
  emoji: string;
  imageUrl?: string;
  inviteCode: string;
  memberIds: string[];
  createdAt: string;
  location?: string;
}

export interface BillItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  participantIds: string[];
}

export type SplitMode = "equal" | "exact" | "itemized";
export type BillSource = "ai" | "manual";

export interface Bill {
  id: string;
  groupId: string;
  title: string;
  icon: string;
  imageUrl?: string;
  paidById: string;
  createdAt: string;
  items: BillItem[];
  splitMode: SplitMode;
  participantIds: string[];
  exactShares?: Record<string, number>;
  vatPercent: number;
  servicePercent: number;
  subtotal: number;
  vatAmount: number;
  serviceAmount: number;
  total: number;
  /** Final amount each member owes for this bill (already includes VAT / service). */
  shares: Record<string, number>;
  source: BillSource;
  note?: string;
}

export type LedgerKind = "bill" | "settlement";

export type VerificationMethod = "checkslips" | "vision_ai";

export interface LedgerEntry {
  id: string;
  groupId: string;
  fromId: string; // debtor
  toId: string; // creditor
  amount: number;
  kind: LedgerKind;
  billId?: string;
  hasSlip?: boolean;
  slipUrl?: string;
  verificationMethod?: VerificationMethod;
  createdAt: string;
}

export interface PaymentProfile {
  method: "promptpay" | "bank";
  promptPay: string;
  bank: string;
  bankId: string;
  accountNumber: string;
  accountName: string;
  qrImage?: string;
}

export interface Profile {
  name: string;
  email: string;
  tone: MemberTone;
  avatarUrl?: string;
}

export interface NewBillInput {
  groupId: string;
  title: string;
  icon: string;
  imageUrl?: string;
  paidById: string;
  source: BillSource;
  splitMode: SplitMode;
  participantIds: string[];
  items: BillItem[];
  exactShares?: Record<string, number>;
  /** Final bill amount for equal / exact manual bills. */
  amount?: number;
  vatPercent: number;
  servicePercent: number;
  note?: string;
}

export interface CalculatedBill {
  shares: Record<string, number>;
  subtotal: number;
  vatAmount: number;
  serviceAmount: number;
  total: number;
}

export interface PairBalance {
  memberId: string;
  /** Positive = they owe you. Negative = you owe them. */
  amount: number;
}

export interface BillDebt {
  /** Unique obligation key (`${billId}:${memberId}`). */
  id: string;
  billId: string;
  groupId: string;
  memberId: string;
  /** Positive = they owe you for this bill. Negative = you owe them for this bill. */
  amount: number;
  /** Original share owed on this bill before partial settlements. */
  originalAmount: number;
  createdAt: string;
}

export type NotificationType = "new_bill" | "settle_up";

export interface AppNotification {
  id: string;
  userId: string;
  actorId: string;
  groupId: string;
  expenseId?: string;
  type: NotificationType;
  title: string;
  message: string;
  amount?: number;
  isRead: boolean;
  createdAt: string;
}

export interface RealtimeConfig {
  url: string;
  key: string;
  topic: string;
}

export interface AppSnapshot {
  currentUserId: string;
  profile: Profile;
  paymentProfile: PaymentProfile;
  members: Member[];
  groups: Group[];
  bills: Bill[];
  ledger: LedgerEntry[];
  notifications: AppNotification[];
  realtime: RealtimeConfig | null;
}
