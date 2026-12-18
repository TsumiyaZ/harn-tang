import type { SessionUser } from "@/lib/auth";
import {
  billDebts,
  buildBillSettlementEntry,
  buildSettlementEntries,
  calculateBill,
  pairBalances,
} from "@/lib/finance";
import type {
  AppNotification,
  AppSnapshot,
  Bill,
  BillItem,
  BillSource,
  Group,
  LedgerEntry,
  Member,
  NewBillInput,
  NotificationType,
  PaymentProfile,
  Profile,
  SplitMode,
  VerificationMethod,
} from "@/lib/types";
import { initialsOf, round2, toneForId } from "@/lib/utils";
import { callRpc, getSupabaseConfig, syncProfile } from "@/lib/supabase";
import { verifySlipVerificationToken } from "@/lib/slip-verifier";
import {
  deleteMediaImage,
  deletePaymentQr,
  mediaPathFromUrl,
  paymentQrPathFromUrl,
  type MediaFolder,
} from "@/lib/supabase-storage";

interface ProfileRow {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  promptpay: string | null;
  bank_id: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  payment_qr_url: string | null;
}

interface GroupRow {
  id: string;
  name: string;
  emoji: string;
  image_url: string | null;
  invite_code: string;
  location: string | null;
  created_at: string;
  member_ids: string[] | null;
}

interface BillRow {
  id: string;
  group_id: string;
  title: string;
  icon: string;
  image_url: string | null;
  paid_by: string;
  split_mode: SplitMode;
  source: BillSource;
  items: BillItem[] | null;
  participant_ids: string[] | null;
  exact_shares: Record<string, number> | null;
  vat_percent: number | string;
  service_percent: number | string;
  subtotal: number | string;
  vat_amount: number | string;
  service_amount: number | string;
  total: number | string;
  shares: Record<string, number> | null;
  note: string | null;
  created_at: string;
}

interface LedgerRow {
  id: string;
  group_id: string;
  from_id: string;
  to_id: string;
  amount: number | string;
  kind: "bill" | "settlement";
  bill_id: string | null;
  has_slip: boolean | null;
  slip_url?: string | null;
  verification_method?: string | null;
  created_at: string;
}

interface NotificationRow {
  id: string;
  user_id: string;
  actor_id: string;
  group_id: string;
  expense_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  amount: number | string | null;
  is_read: boolean;
  created_at: string;
}

interface StateRows {
  profile: ProfileRow | null;
  members: ProfileRow[] | null;
  groups: GroupRow[] | null;
  bills: BillRow[] | null;
  ledger: LedgerRow[] | null;
  notifications: NotificationRow[] | null;
  realtime_topic: string | null;
}

export interface PreviewMember {
  id: string;
  name: string;
  avatarUrl?: string;
}

export interface GroupPreview {
  id: string;
  name: string;
  emoji: string;
  imageUrl?: string;
  inviteCode: string;
  location?: string;
  memberCount: number;
  total: number;
  isMember: boolean;
  members: PreviewMember[];
}

function num(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function numberMap(
  value: Record<string, number | string> | null | undefined,
): Record<string, number> {
  if (!value) return {};
  return Object.fromEntries(
    Object.entries(value).map(([key, amount]) => [key, num(amount)]),
  );
}

function mapPayment(row: ProfileRow | null): PaymentProfile {
  return {
    method: "bank",
    promptPay: row?.promptpay ?? "",
    bank: row?.bank_name ?? "ธนาคารกสิกรไทย (KBank)",
    bankId: row?.bank_id ?? "kbank",
    accountNumber: row?.account_number ?? "",
    accountName: row?.account_name ?? row?.name ?? "",
    qrImage: row?.payment_qr_url ?? "",
  };
}

function mapMember(row: ProfileRow): Member {
  return {
    id: row.id,
    name: row.name,
    initial: initialsOf(row.name),
    tone: toneForId(row.id),
    email: row.email,
    picture: row.avatar_url ?? undefined,
    payment: mapPayment(row),
  };
}

function mapProfile(row: ProfileRow): Profile {
  return {
    name: row.name,
    email: row.email,
    tone: toneForId(row.id),
    avatarUrl: row.avatar_url ?? undefined,
  };
}

function mapGroup(row: GroupRow): Group {
  return {
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    imageUrl: row.image_url ?? undefined,
    inviteCode: row.invite_code,
    memberIds: row.member_ids ?? [],
    createdAt: row.created_at,
    location: row.location ?? undefined,
  };
}

function mapBill(row: BillRow): Bill {
  return {
    id: row.id,
    groupId: row.group_id,
    title: row.title,
    icon: row.icon,
    imageUrl: row.image_url ?? undefined,
    paidById: row.paid_by,
    createdAt: row.created_at,
    items: (row.items ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      quantity: num(item.quantity),
      unitPrice: num(item.unitPrice),
      participantIds: item.participantIds ?? [],
    })),
    splitMode: row.split_mode,
    participantIds: row.participant_ids ?? [],
    exactShares: row.exact_shares ? numberMap(row.exact_shares) : undefined,
    vatPercent: num(row.vat_percent),
    servicePercent: num(row.service_percent),
    subtotal: num(row.subtotal),
    vatAmount: num(row.vat_amount),
    serviceAmount: num(row.service_amount),
    total: num(row.total),
    shares: numberMap(row.shares),
    source: row.source,
    note: row.note ?? undefined,
  };
}

function mapLedger(row: LedgerRow): LedgerEntry {
  const method: VerificationMethod | undefined =
    row.verification_method === "checkslips" ||
    row.verification_method === "vision_ai"
      ? row.verification_method
      : undefined;

  return {
    id: row.id,
    groupId: row.group_id,
    fromId: row.from_id,
    toId: row.to_id,
    amount: num(row.amount),
    kind: row.kind,
    billId: row.bill_id ?? undefined,
    hasSlip: Boolean(row.has_slip),
    slipUrl: row.slip_url ?? undefined,
    verificationMethod: method,
    createdAt: row.created_at,
  };
}

function mapNotification(row: NotificationRow): AppNotification {
  const parsedAmount =
    row.amount === null || row.amount === undefined
      ? undefined
      : num(row.amount);

  return {
    id: row.id,
    userId: row.user_id,
    actorId: row.actor_id,
    groupId: row.group_id,
    expenseId: row.expense_id ?? undefined,
    type: row.type === "settle_up" ? "settle_up" : "new_bill",
    title: row.title,
    message: row.message,
    amount:
      parsedAmount !== undefined && parsedAmount > 0.004
        ? parsedAmount
        : undefined,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

function token(): string {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  return config.token;
}

async function rawState(userId: string): Promise<StateRows | null> {
  return callRpc<StateRows>("ht_get_state", {
    p_token: token(),
    p_id: userId,
  });
}

/** Load every group, bill and ledger row the current user can see. */
export async function loadAppState(user: SessionUser): Promise<AppSnapshot> {
  let state = await rawState(user.sub);

  if (!state?.profile) {
    await syncProfile(user);
    state = await rawState(user.sub);
  }

  if (!state?.profile) {
    throw new Error("Profile is unavailable");
  }

  const config = getSupabaseConfig();

  return {
    currentUserId: state.profile.id,
    profile: mapProfile(state.profile),
    paymentProfile: mapPayment(state.profile),
    members: (state.members ?? []).map(mapMember),
    groups: (state.groups ?? []).map(mapGroup),
    bills: (state.bills ?? []).map(mapBill),
    ledger: (state.ledger ?? []).map(mapLedger),
    notifications: (state.notifications ?? []).map(mapNotification),
    realtime:
      config && state.realtime_topic
        ? { url: config.url, key: config.key, topic: state.realtime_topic }
        : null,
  };
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function markNotificationReadRecord(
  user: SessionUser,
  notificationId: string,
): Promise<boolean> {
  const id = notificationId.trim();
  if (!UUID_RE.test(id)) return false;

  const updated = await callRpc<boolean>("ht_mark_notification_read", {
    p_token: token(),
    p_id: user.sub,
    p_notification_id: id,
  });

  return Boolean(updated);
}

export async function markAllNotificationsReadRecord(
  user: SessionUser,
): Promise<number> {
  const count = await callRpc<number>("ht_mark_all_notifications_read", {
    p_token: token(),
    p_id: user.sub,
  });

  return num(count);
}

function sanitizeMediaImage(
  value: string | null | undefined,
  folder: MediaFolder,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return mediaPathFromUrl(trimmed, folder) ? trimmed : null;
}

export async function createGroupRecord(
  user: SessionUser,
  input: { name: string; emoji: string; location?: string; imageUrl?: string },
): Promise<Group> {
  const row = await callRpc<GroupRow>("ht_create_group", {
    p_token: token(),
    p_id: user.sub,
    p_name: input.name,
    p_emoji: input.emoji,
    p_location: input.location ?? null,
    p_image_url: sanitizeMediaImage(input.imageUrl, "groups"),
  });

  if (!row) throw new Error("create_group_failed");
  return mapGroup(row);
}

export async function updateGroupRecord(
  user: SessionUser,
  groupId: string,
  input: { name: string; emoji: string; imageUrl?: string | null },
): Promise<Group> {
  if (!UUID_RE.test(groupId)) throw new Error("invalid_group_id");

  const nextImageUrl = sanitizeMediaImage(input.imageUrl, "groups");
  const result = await callRpc<{
    group: GroupRow;
    previous_image_url: string | null;
  } | null>("ht_update_group", {
    p_token: token(),
    p_id: user.sub,
    p_group_id: groupId,
    p_name: input.name.trim(),
    p_emoji: input.emoji,
    p_image_url: nextImageUrl,
  });

  if (!result?.group) throw new Error("update_group_failed");

  const config = getSupabaseConfig();
  if (
    config &&
    result.previous_image_url &&
    result.previous_image_url !== nextImageUrl
  ) {
    await deleteMediaImage(config, result.previous_image_url, "groups");
  }

  return mapGroup(result.group);
}

export async function leaveGroupRecord(
  user: SessionUser,
  groupId: string,
): Promise<{ left: boolean; groupDeleted: boolean }> {
  if (!UUID_RE.test(groupId)) throw new Error("invalid_group_id");

  const state = await loadAppState(user);
  const group = state.groups.find((g) => g.id === groupId);
  if (!group || !group.memberIds.includes(user.sub)) {
    return { left: false, groupDeleted: false };
  }

  // Prevent leaving a shared group while you still have unpaid bills in it.
  if (group.memberIds.length > 1) {
    const unpaid = billDebts(state.ledger, user.sub, groupId);
    if (unpaid.length > 0) {
      throw new Error("unsettled_group_debts");
    }
  }

  const result = await callRpc<{
    left: boolean;
    group_deleted: boolean;
    image_url: string | null;
  } | null>("ht_leave_group", {
    p_token: token(),
    p_id: user.sub,
    p_group_id: groupId,
  });

  const config = getSupabaseConfig();
  if (config && result?.group_deleted && result.image_url) {
    await deleteMediaImage(config, result.image_url, "groups");
  }

  return {
    left: Boolean(result?.left),
    groupDeleted: Boolean(result?.group_deleted),
  };
}

export async function joinGroupRecord(
  user: SessionUser,
  code: string,
): Promise<Group | null> {
  const row = await callRpc<GroupRow | null>("ht_join_group", {
    p_token: token(),
    p_id: user.sub,
    p_code: code,
  });

  return row ? mapGroup(row) : null;
}

export async function previewGroupRecord(
  user: SessionUser,
  code: string,
): Promise<GroupPreview | null> {
  const result = await callRpc<
    | {
        id: string;
        name: string;
        emoji: string;
        image_url: string | null;
        invite_code: string;
        location: string | null;
        member_count: number;
        total: number | string;
        is_member: boolean;
        members: { id: string; name: string; avatar_url: string | null }[];
      }
    | null
  >("ht_preview_group", {
    p_token: token(),
    p_id: user.sub,
    p_code: code,
  });

  if (!result) return null;

  return {
    id: result.id,
    name: result.name,
    emoji: result.emoji,
    imageUrl: result.image_url ?? undefined,
    inviteCode: result.invite_code,
    location: result.location ?? undefined,
    memberCount: num(result.member_count),
    total: num(result.total),
    isMember: Boolean(result.is_member),
    members: (result.members ?? []).map((member) => ({
      id: member.id,
      name: member.name,
      avatarUrl: member.avatar_url ?? undefined,
    })),
  };
}

export function validateBillInput(input: NewBillInput): string | null {
  if (!input?.groupId) return "missing_group";
  if (!input.title?.trim()) return "missing_title";
  if (!["equal", "exact", "itemized"].includes(input.splitMode)) {
    return "invalid_split_mode";
  }
  if (!input.paidById) return "missing_payer";

  if (input.splitMode === "equal" && input.items.length === 0) {
    if (!(Number(input.amount) > 0)) return "missing_amount";
    if (input.participantIds.length === 0) return "missing_participants";
  }
  if (input.splitMode === "exact") {
    const total = Object.values(input.exactShares ?? {}).reduce(
      (sum, value) => sum + Number(value || 0),
      0,
    );
    if (!(total > 0)) return "missing_amount";
  }
  if (input.splitMode === "itemized") {
    if (input.items.length === 0) return "missing_items";
    if (input.items.some((item) => item.participantIds.length === 0)) {
      return "missing_item_participants";
    }
  }

  const total = calculateBill(input).total;
  if (!(total > 0)) return "missing_amount";
  return null;
}

export async function addBillRecord(
  user: SessionUser,
  input: NewBillInput,
): Promise<Bill> {
  const calculated = calculateBill(input);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  const payload = {
    id,
    title: input.title.trim(),
    icon: input.icon || "receipt_long",
    imageUrl: sanitizeMediaImage(input.imageUrl, "bills"),
    paidById: input.paidById,
    splitMode: input.splitMode,
    source: input.source ?? "manual",
    items: input.items,
    participantIds: input.participantIds,
    exactShares: input.exactShares,
    vatPercent: Math.max(0, input.vatPercent || 0),
    servicePercent: Math.max(0, input.servicePercent || 0),
    subtotal: calculated.subtotal,
    vatAmount: calculated.vatAmount,
    serviceAmount: calculated.serviceAmount,
    total: calculated.total,
    shares: calculated.shares,
    note: input.note?.trim() || null,
    createdAt,
  };

  const entries = Object.entries(calculated.shares)
    .filter(([memberId, amount]) => memberId !== input.paidById && amount > 0.004)
    .map(([memberId, amount]) => ({
      id: crypto.randomUUID(),
      groupId: input.groupId,
      fromId: memberId,
      toId: input.paidById,
      amount: round2(amount),
      kind: "bill" as const,
      billId: id,
      createdAt,
    }));

  const row = await callRpc<BillRow>("ht_add_bill", {
    p_token: token(),
    p_id: user.sub,
    p_group_id: input.groupId,
    p_bill: payload,
    p_entries: entries,
  });

  if (!row) throw new Error("add_bill_failed");
  return mapBill(row);
}

export async function updateBillRecord(
  user: SessionUser,
  billId: string,
  input: NewBillInput,
): Promise<Bill> {
  if (!UUID_RE.test(billId)) throw new Error("invalid_bill_id");

  const calculated = calculateBill(input);
  const nextImageUrl = sanitizeMediaImage(input.imageUrl, "bills");

  const payload = {
    title: input.title.trim(),
    icon: input.icon || "receipt_long",
    imageUrl: nextImageUrl,
    paidById: input.paidById,
    splitMode: input.splitMode,
    items: input.items,
    participantIds: input.participantIds,
    exactShares: input.exactShares,
    vatPercent: Math.max(0, input.vatPercent || 0),
    servicePercent: Math.max(0, input.servicePercent || 0),
    subtotal: calculated.subtotal,
    vatAmount: calculated.vatAmount,
    serviceAmount: calculated.serviceAmount,
    total: calculated.total,
    shares: calculated.shares,
    note: input.note?.trim() || null,
  };

  const entries = Object.entries(calculated.shares)
    .filter(([memberId, amount]) => memberId !== input.paidById && amount > 0.004)
    .map(([memberId, amount]) => ({
      id: crypto.randomUUID(),
      groupId: input.groupId,
      fromId: memberId,
      toId: input.paidById,
      amount: round2(amount),
      kind: "bill" as const,
      billId,
    }));

  const result = await callRpc<{
    bill: BillRow;
    previous_image_url: string | null;
  } | null>("ht_update_bill", {
    p_token: token(),
    p_id: user.sub,
    p_bill_id: billId,
    p_bill: payload,
    p_entries: entries,
  });

  if (!result?.bill) throw new Error("update_bill_failed");

  const config = getSupabaseConfig();
  if (
    config &&
    result.previous_image_url &&
    result.previous_image_url !== nextImageUrl
  ) {
    await deleteMediaImage(config, result.previous_image_url, "bills");
  }

  return mapBill(result.bill);
}

export interface SettlementSlip {
  dataUrl?: string;
  url?: string;
  name?: string;
  verificationToken?: string;
}

export async function checkSlipDuplicate(input: {
  qrHash?: string | null;
  transRef?: string | null;
}): Promise<{ isDuplicate: boolean; reason: "qr_hash" | "trans_ref" | null }> {
  const qrHash = input.qrHash?.trim() || null;
  const transRef = input.transRef?.trim() || null;
  if (!qrHash && !transRef) {
    return { isDuplicate: false, reason: null };
  }

  const row = await callRpc<{
    is_duplicate?: boolean;
    reason?: "qr_hash" | "trans_ref" | null;
  }>("ht_check_slip_duplicate", {
    p_token: token(),
    p_qr_hash: qrHash,
    p_trans_ref: transRef,
  });

  return {
    isDuplicate: Boolean(row?.is_duplicate),
    reason: row?.reason ?? null,
  };
}

function sanitizeImageDataUrl(value?: string | null): string | null {
  if (!value) return null;
  if (!/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value)) return null;
  if (value.length > 1_500_000) return null;
  return value;
}

function sanitizeSlip(slip?: SettlementSlip | null): string | null {
  return sanitizeImageDataUrl(slip?.dataUrl);
}

/**
 * Payment QRs live in the `payment-qrs` Storage bucket, but profiles created
 * before Storage existed still hold base64 data URLs. Accept both and drop
 * anything that points somewhere else.
 */
function sanitizePaymentQr(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (paymentQrPathFromUrl(trimmed)) return trimmed;
  return sanitizeImageDataUrl(trimmed);
}

export async function recordSettlement(
  user: SessionUser,
  input: {
    otherId: string;
    amount: number;
    slip?: SettlementSlip | null;
    billId?: string;
  },
): Promise<number> {
  if (!input.otherId || input.otherId === user.sub) {
    throw new Error("invalid_counterparty");
  }

  const state = await loadAppState(user);
  const other = state.members.find((member) => member.id === input.otherId);
  if (!other) throw new Error("unknown_member");

  const now = new Date().toISOString();
  const billId = input.billId?.trim() || undefined;

  let result: { entries: LedgerEntry[]; settled: number };
  let amount: number;

  if (billId) {
    const debt = billDebts(state.ledger, user.sub).find(
      (row) => row.billId === billId && row.memberId === input.otherId,
    );
    if (!debt) return 0;

    const outstanding = Math.abs(debt.amount);
    amount = round2(
      Math.min(Math.max(Number(input.amount) || 0, 0), outstanding),
    );
    if (amount <= 0.004) return 0;

    result = buildBillSettlementEntry({
      debt,
      meId: user.sub,
      amount,
      createdAt: now,
      makeId: () => crypto.randomUUID(),
    });
  } else {
    const pair = pairBalances(state.ledger, user.sub).find(
      (row) => row.memberId === input.otherId,
    );
    const outstanding = Math.abs(pair?.amount ?? 0);
    amount = round2(
      Math.min(Math.max(Number(input.amount) || 0, 0), outstanding),
    );
    if (amount <= 0.004) return 0;

    const groupIds = state.groups
      .filter(
        (group) =>
          group.memberIds.includes(user.sub) &&
          group.memberIds.includes(input.otherId),
      )
      .map((group) => group.id);

    result = buildSettlementEntries({
      ledger: state.ledger,
      meId: user.sub,
      otherId: input.otherId,
      amount,
      groupIds,
      createdAt: now,
      makeId: () => crypto.randomUUID(),
    });
  }

  if (result.entries.length === 0) return 0;

  const verifiedSlip = input.slip?.verificationToken
    ? verifySlipVerificationToken(input.slip.verificationToken)
    : null;

  if (input.slip?.verificationToken && !verifiedSlip) {
    throw new Error("invalid_slip_verification");
  }

  if (verifiedSlip) {
    if (
      verifiedSlip.userId !== user.sub ||
      verifiedSlip.counterpartyId !== input.otherId
    ) {
      throw new Error("invalid_slip_verification");
    }
    if (
      verifiedSlip.amount !== null &&
      Math.abs(verifiedSlip.amount - amount) > 0.015
    ) {
      throw new Error("slip_amount_mismatch");
    }
  }

  const slipUrl = verifiedSlip
    ? sanitizeMediaImage(verifiedSlip.slipUrl, "slips")
    : sanitizeMediaImage(input.slip?.url, "slips") ?? sanitizeSlip(input.slip);
  const entries = result.entries.map((entry) => ({ ...entry, slipUrl }));

  const slipVerificationPayload = verifiedSlip
    ? {
        counterpartyId: verifiedSlip.counterpartyId,
        slipUrl,
        qrHash: verifiedSlip.qrHash,
        transRef: verifiedSlip.transRef,
        amount: verifiedSlip.amount,
        expectedAmount: amount,
        senderName: verifiedSlip.senderName,
        receiverName: verifiedSlip.receiverName,
        receiverAccount: verifiedSlip.receiverAccount,
        transactionDate: verifiedSlip.transactionDate,
        verificationMethod: verifiedSlip.verificationMethod,
        status:
          verifiedSlip.amount !== null &&
          Math.abs(verifiedSlip.amount - amount) <= 0.015 &&
          verifiedSlip.status === "verified"
            ? "verified"
            : "warning",
        checkslipsId: verifiedSlip.checkslipsId,
      }
    : null;

  try {
    await callRpc("ht_add_ledger_entries", {
      p_token: token(),
      p_id: user.sub,
      p_entries: entries,
      p_slip_verification: slipVerificationPayload,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("duplicate_slip") || message.includes("23505")) {
      throw new Error("duplicate_slip");
    }
    throw err;
  }

  return result.settled;
}

export async function updateProfileRecord(
  user: SessionUser,
  patch: Partial<PaymentProfile> & { name?: string; email?: string },
): Promise<{ profile: Profile; paymentProfile: PaymentProfile }> {
  const state = await loadAppState(user);
  const payment = state.paymentProfile;
  const previousQr = payment.qrImage ?? null;
  const nextQr =
    patch.qrImage === undefined
      ? previousQr
      : sanitizePaymentQr(patch.qrImage);

  const row = await callRpc<ProfileRow>("ht_update_profile", {
    p_token: token(),
    p_id: user.sub,
    p_name: patch.name?.trim() || state.profile.name,
    p_promptpay: patch.promptPay ?? payment.promptPay,
    p_bank_id: patch.bankId ?? payment.bankId,
    p_bank_name: patch.bank ?? payment.bank,
    p_account_number: patch.accountNumber ?? payment.accountNumber,
    p_account_name: patch.accountName ?? payment.accountName,
    p_payment_qr_url: nextQr,
  });

  if (!row) throw new Error("update_profile_failed");

  // Remove the replaced image only after the profile was saved, so a failed
  // save never leaves the user without a QR.
  const config = getSupabaseConfig();
  if (config && previousQr && previousQr !== nextQr) {
    await deletePaymentQr(config, previousQr);
  }

  return {
    profile: mapProfile(row),
    paymentProfile: mapPayment(row),
  };
}
