import type {
  Bill,
  BillDebt,
  CalculatedBill,
  LedgerEntry,
  NewBillInput,
  PairBalance,
} from "./types";
import { round2 } from "./utils";

/** Split a money amount into cents so the parts always add back up. */
export function splitEvenly(total: number, memberIds: string[]) {
  const result: Record<string, number> = {};
  const ids = Array.from(new Set(memberIds));
  if (ids.length === 0) return result;

  const cents = Math.round(total * 100);
  const base = Math.floor(cents / ids.length);
  const remainder = cents - base * ids.length;

  ids.forEach((id, index) => {
    result[id] = (base + (index < Math.abs(remainder) ? 1 : 0)) / 100;
  });
  return result;
}

/** Allocate `total` proportionally to weights, with cent-perfect rounding. */
export function allocateProportional(
  total: number,
  weights: Record<string, number>,
) {
  const result: Record<string, number> = {};
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  if (entries.length === 0) return result;

  const weightSum = entries.reduce((sum, [, weight]) => sum + weight, 0);
  const totalCents = Math.round(total * 100);

  const parts = entries.map(([id, weight]) => {
    const raw = (totalCents * weight) / weightSum;
    return { id, floor: Math.floor(raw), fraction: raw - Math.floor(raw) };
  });

  let remaining =
    totalCents - parts.reduce((sum, part) => sum + part.floor, 0);

  parts
    .slice()
    .sort((a, b) => b.fraction - a.fraction)
    .forEach((part) => {
      if (remaining > 0) {
        part.floor += 1;
        remaining -= 1;
      }
    });

  parts.forEach((part) => {
    result[part.id] = part.floor / 100;
  });
  return result;
}

function itemsSubtotal(items: NewBillInput["items"]) {
  return round2(
    items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0,
    ),
  );
}

function itemizedBaseShares(items: NewBillInput["items"]) {
  const weights: Record<string, number> = {};
  items.forEach((item) => {
    if (item.participantIds.length === 0) return;
    const parts = splitEvenly(
      item.quantity * item.unitPrice,
      item.participantIds,
    );
    Object.entries(parts).forEach(([id, amount]) => {
      weights[id] = (weights[id] ?? 0) + amount;
    });
  });
  return weights;
}

/**
 * Single source of truth for bill math.
 * - itemized: assign each item, then spread VAT / service proportionally
 * - ai + equal: split the scanned total evenly between selected members
 * - manual equal / exact: the entered amount is already final
 */
export function calculateBill(input: NewBillInput): CalculatedBill {
  const vatPercent = Math.max(0, input.vatPercent || 0);
  const servicePercent = Math.max(0, input.servicePercent || 0);
  const subtotal = itemsSubtotal(input.items);
  const hasItems = input.items.length > 0;

  if (input.splitMode === "itemized") {
    const vatAmount = round2((subtotal * vatPercent) / 100);
    const serviceAmount = round2((subtotal * servicePercent) / 100);
    const total = round2(subtotal + vatAmount + serviceAmount);
    const weights = itemizedBaseShares(input.items);
    return {
      shares: allocateProportional(total, weights),
      subtotal,
      vatAmount,
      serviceAmount,
      total,
    };
  }

  if (input.splitMode === "equal") {
    if (hasItems) {
      const vatAmount = round2((subtotal * vatPercent) / 100);
      const serviceAmount = round2((subtotal * servicePercent) / 100);
      const total = round2(subtotal + vatAmount + serviceAmount);
      return {
        shares: splitEvenly(total, input.participantIds),
        subtotal,
        vatAmount,
        serviceAmount,
        total,
      };
    }

    const total = round2(input.amount ?? 0);
    return {
      shares: splitEvenly(total, input.participantIds),
      subtotal: total,
      vatAmount: 0,
      serviceAmount: 0,
      total,
    };
  }

  // exact amounts
  const shares: Record<string, number> = {};
  input.participantIds.forEach((id) => {
    shares[id] = round2(input.exactShares?.[id] ?? 0);
  });
  const total = round2(
    Object.values(shares).reduce((sum, value) => sum + value, 0),
  );
  return {
    shares,
    subtotal: total,
    vatAmount: 0,
    serviceAmount: 0,
    total,
  };
}

export function groupTotal(bills: Bill[], groupId: string) {
  return round2(
    bills
      .filter((bill) => bill.groupId === groupId)
      .reduce((sum, bill) => sum + bill.total, 0),
  );
}

/** Net position of one member inside a group. Positive = friends owe you. */
export function groupNet(
  ledger: LedgerEntry[],
  groupId: string,
  memberId: string,
) {
  let net = 0;
  for (const entry of ledger) {
    if (entry.groupId !== groupId) continue;
    if (entry.toId === memberId) net += entry.amount;
    if (entry.fromId === memberId) net -= entry.amount;
  }
  return round2(net);
}

/**
 * Net balance against every other person, optionally limited to one group.
 * Pair-wise netting implements the debt simplification rule in the spec.
 */
export function pairBalances(
  ledger: LedgerEntry[],
  memberId: string,
  groupId?: string,
): PairBalance[] {
  const net = new Map<string, number>();

  for (const entry of ledger) {
    if (groupId && entry.groupId !== groupId) continue;
    if (entry.fromId === memberId && entry.toId !== memberId) {
      net.set(entry.toId, round2((net.get(entry.toId) ?? 0) - entry.amount));
    } else if (entry.toId === memberId && entry.fromId !== memberId) {
      net.set(
        entry.fromId,
        round2((net.get(entry.fromId) ?? 0) + entry.amount),
      );
    }
  }

  return Array.from(net.entries())
    .filter(([, amount]) => Math.abs(amount) > 0.004)
    .map(([id, amount]) => ({ memberId: id, amount }))
    .sort((a, b) => a.amount - b.amount);
}

export function debtSummary(items: Array<{ amount: number }>) {
  let owedToYou = 0;
  let youOwe = 0;
  for (const item of items) {
    if (item.amount > 0) owedToYou += item.amount;
    else youOwe += Math.abs(item.amount);
  }
  return {
    owedToYou: round2(owedToYou),
    youOwe: round2(youOwe),
  };
}

/**
 * Unpaid debts separated per bill (never merging separate bills into one balance).
 * - Bill-linked settlements (`entry.billId`) offset that exact bill.
 * - Legacy settlements without `billId` offset the oldest unpaid bill(s) in the
 *   same group & direction (FIFO) so historical data stays accurate.
 */
export function billDebts(
  ledger: LedgerEntry[],
  memberId: string,
  groupId?: string,
): BillDebt[] {
  interface MutableDebt extends BillDebt {
    remaining: number;
  }

  const byBillKey = new Map<string, MutableDebt>();
  const billSettlements: LedgerEntry[] = [];
  const legacySettlements: LedgerEntry[] = [];

  for (const entry of ledger) {
    if (groupId && entry.groupId !== groupId) continue;
    const involvesMe =
      (entry.fromId === memberId && entry.toId !== memberId) ||
      (entry.toId === memberId && entry.fromId !== memberId);
    if (!involvesMe) continue;

    if (entry.kind === "bill") {
      const otherId = entry.fromId === memberId ? entry.toId : entry.fromId;
      const signed =
        entry.fromId === memberId ? -entry.amount : entry.amount;
      const billKey = entry.billId ?? entry.id;
      const id = `${billKey}:${otherId}`;
      const existing = byBillKey.get(id);

      if (existing) {
        existing.originalAmount = round2(existing.originalAmount + Math.abs(signed));
        existing.remaining = round2(existing.remaining + signed);
      } else {
        byBillKey.set(id, {
          id,
          billId: billKey,
          groupId: entry.groupId,
          memberId: otherId,
          amount: signed,
          originalAmount: round2(Math.abs(signed)),
          remaining: round2(signed),
          createdAt: entry.createdAt,
        });
      }
    } else if (entry.kind === "settlement") {
      if (entry.billId) {
        billSettlements.push(entry);
      } else {
        legacySettlements.push(entry);
      }
    }
  }

  // 1) Apply bill-specific settlements directly to their matching bill obligation.
  for (const entry of billSettlements) {
    const otherId = entry.fromId === memberId ? entry.toId : entry.fromId;
    const delta = entry.fromId === memberId ? -entry.amount : entry.amount;
    const target = byBillKey.get(`${entry.billId}:${otherId}`);
    if (!target) continue;

    // Only apply settlement in the offsetting direction, never flipping sign past 0.
    if (target.remaining < 0 && delta > 0) {
      target.remaining = round2(Math.min(0, target.remaining + delta));
    } else if (target.remaining > 0 && delta < 0) {
      target.remaining = round2(Math.max(0, target.remaining + delta));
    }
  }

  // 2) Apply legacy unlinked settlements FIFO to oldest unpaid bills in the same group.
  const orderedDebts = Array.from(byBillKey.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const orderedLegacy = legacySettlements.sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  for (const entry of orderedLegacy) {
    const otherId = entry.fromId === memberId ? entry.toId : entry.fromId;
    // Reverse entry: toId === me cancels my debt (remaining < 0); fromId === me cancels their debt (remaining > 0)
    const cancelsMyDebt = entry.toId === memberId;
    let pool = round2(entry.amount);

    for (const debt of orderedDebts) {
      if (pool <= 0.004) break;
      if (debt.groupId !== entry.groupId || debt.memberId !== otherId) continue;

      if (cancelsMyDebt && debt.remaining < -0.004) {
        const take = round2(Math.min(pool, Math.abs(debt.remaining)));
        debt.remaining = round2(debt.remaining + take);
        pool = round2(pool - take);
      } else if (!cancelsMyDebt && debt.remaining > 0.004) {
        const take = round2(Math.min(pool, debt.remaining));
        debt.remaining = round2(debt.remaining - take);
        pool = round2(pool - take);
      }
    }
  }

  return Array.from(byBillKey.values())
    .filter((debt) => Math.abs(debt.remaining) > 0.004)
    .map((debt) => ({
      id: debt.id,
      billId: debt.billId,
      groupId: debt.groupId,
      memberId: debt.memberId,
      amount: round2(debt.remaining),
      originalAmount: debt.originalAmount,
      createdAt: debt.createdAt,
    }))
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
}

/** Create a single reverse ledger entry linked directly to one specific bill. */
export function buildBillSettlementEntry(options: {
  debt: BillDebt;
  meId: string;
  amount: number;
  createdAt: string;
  makeId: () => string;
}): { entries: LedgerEntry[]; settled: number } {
  const { debt, meId, amount, createdAt, makeId } = options;
  const outstanding = Math.abs(debt.amount);
  const take = round2(Math.min(Math.max(Number(amount) || 0, 0), outstanding));
  if (take <= 0.004) return { entries: [], settled: 0 };

  const entry: LedgerEntry = {
    id: makeId(),
    groupId: debt.groupId,
    fromId: debt.amount < 0 ? debt.memberId : meId,
    toId: debt.amount < 0 ? meId : debt.memberId,
    amount: take,
    kind: "settlement",
    billId: debt.billId,
    createdAt,
  };

  return { entries: [entry], settled: take };
}

export function pairNetForGroup(
  ledger: LedgerEntry[],
  groupId: string,
  meId: string,
  otherId: string,
) {
  let net = 0;
  for (const entry of ledger) {
    if (entry.groupId !== groupId) continue;
    if (entry.fromId === meId && entry.toId === otherId) net -= entry.amount;
    if (entry.fromId === otherId && entry.toId === meId) net += entry.amount;
  }
  return round2(net);
}

/**
 * Create reverse ledger entries that offset a debt in either direction.
 * The overall pair balance decides whether this is "I pay" or "I received".
 * A settlement is recorded in the opposite direction on paper, which cancels
 * the outstanding balance while keeping the original bill history intact.
 */
export function buildSettlementEntries(options: {
  ledger: LedgerEntry[];
  meId: string;
  otherId: string;
  amount: number;
  groupIds: string[];
  createdAt: string;
  makeId: () => string;
}) {
  const { ledger, meId, otherId, amount, groupIds, createdAt, makeId } =
    options;

  const nets = groupIds.map((groupId) => ({
    groupId,
    // positive when the other person owes me, negative when I owe them
    net: pairNetForGroup(ledger, groupId, meId, otherId),
  }));
  const totalNet = round2(nets.reduce((sum, row) => sum + row.net, 0));

  let remaining = round2(amount);
  const created: LedgerEntry[] = [];

  const rows = nets
    .filter((row) =>
      totalNet < 0 ? row.net < -0.004 : row.net > 0.004,
    )
    .map((row) => ({
      groupId: row.groupId,
      // when I owe them, the cancellable amount is -net; vice versa
      debt: Math.abs(row.net),
    }))
    .sort((a, b) => b.debt - a.debt);

  for (const row of rows) {
    if (remaining <= 0.004) break;
    const take = round2(Math.min(remaining, row.debt));
    if (take <= 0.004) continue;
    created.push({
      id: makeId(),
      groupId: row.groupId,
      // reverse entry cancels the pair balance
      fromId: totalNet < 0 ? otherId : meId,
      toId: totalNet < 0 ? meId : otherId,
      amount: take,
      kind: "settlement",
      createdAt,
    });
    remaining = round2(remaining - take);
  }

  return { entries: created, settled: round2(amount - remaining) };
}

export function settlementHistory(ledger: LedgerEntry[], meId: string) {
  return ledger
    .filter(
      (entry) =>
        entry.kind === "settlement" &&
        (entry.fromId === meId || entry.toId === meId),
    )
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
}

export interface BillMemberPaymentStatus {
  memberId: string;
  share: number;
  paidAmount: number;
  remaining: number;
  status: "payer" | "paid" | "partial" | "unpaid";
  slipUrl?: string;
}

/**
 * Per-participant payment status for one bill (who paid, partial, or unpaid).
 * Uses `billDebts` from the payer's perspective so both direct bill settlements
 * and legacy FIFO settlements stay 100% consistent with `/debts`.
 */
export function billPaymentStatuses(
  bill: Bill,
  ledger: LedgerEntry[],
): Record<string, BillMemberPaymentStatus> {
  const unpaidFromPayer = billDebts(ledger, bill.paidById, bill.groupId).filter(
    (debt) => debt.billId === bill.id && debt.amount > 0.004,
  );
  const remainingByMember = new Map<string, number>();
  for (const debt of unpaidFromPayer) {
    remainingByMember.set(debt.memberId, debt.amount);
  }

  const hasBillLedgerEntry = new Set<string>();
  const slipByMember = new Map<string, { url: string; createdAt: number }>();

  for (const entry of ledger) {
    if (entry.billId !== bill.id) continue;
    if (entry.kind === "bill" && entry.toId === bill.paidById) {
      hasBillLedgerEntry.add(entry.fromId);
    } else if (entry.kind === "settlement" && entry.slipUrl) {
      const otherId =
        entry.fromId === bill.paidById
          ? entry.toId
          : entry.toId === bill.paidById
            ? entry.fromId
            : null;
      if (!otherId) continue;
      const ts = new Date(entry.createdAt).getTime();
      const prev = slipByMember.get(otherId);
      if (!prev || ts >= prev.createdAt) {
        slipByMember.set(otherId, { url: entry.slipUrl, createdAt: ts });
      }
    }
  }

  const result: Record<string, BillMemberPaymentStatus> = {};
  for (const [memberId, rawShare] of Object.entries(bill.shares)) {
    const share = round2(rawShare);
    if (share <= 0.004) continue;

    if (memberId === bill.paidById) {
      result[memberId] = {
        memberId,
        share,
        paidAmount: share,
        remaining: 0,
        status: "payer",
      };
      continue;
    }

    const remaining = hasBillLedgerEntry.has(memberId)
      ? round2(Math.min(share, remainingByMember.get(memberId) ?? 0))
      : share;
    const paidAmount = round2(Math.max(0, share - remaining));
    const status =
      remaining <= 0.004
        ? "paid"
        : paidAmount > 0.004
          ? "partial"
          : "unpaid";

    result[memberId] = {
      memberId,
      share,
      paidAmount,
      remaining,
      status,
      slipUrl: slipByMember.get(memberId)?.url,
    };
  }

  return result;
}
