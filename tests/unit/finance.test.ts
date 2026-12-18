import { describe, expect, it } from "vitest";
import {
  billDebts,
  billPaymentStatuses,
  buildBillSettlementEntry,
  buildSettlementEntries,
  calculateBill,
  debtSummary,
  groupNet,
  pairBalances,
  splitEvenly,
} from "@/lib/finance";
import type { Bill, LedgerEntry } from "@/lib/types";

describe("finance calculations", () => {
  it("splits unevenly divisible totals with cent-perfect sum", () => {
    const shares = splitEvenly(100, ["u1", "u2", "u3"]);
    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    expect(Math.round(sum * 100)).toBe(10000);
    expect(shares.u1).toBe(33.34);
    expect(shares.u2).toBe(33.33);
    expect(shares.u3).toBe(33.33);
  });

  it("calculates itemized bill with proportional VAT and service charge", () => {
    const result = calculateBill({
      groupId: "g1",
      title: "ชาบู",
      icon: "restaurant",
      paidById: "u1",
      source: "ai",
      splitMode: "itemized",
      participantIds: ["u1", "u2"],
      items: [
        {
          id: "i1",
          name: "ชุดเนื้อ",
          quantity: 1,
          unitPrice: 600,
          participantIds: ["u1", "u2"],
        },
        {
          id: "i2",
          name: "เบียร์",
          quantity: 2,
          unitPrice: 100,
          participantIds: ["u2"],
        },
      ],
      vatPercent: 7,
      servicePercent: 10,
    });

    expect(result.subtotal).toBe(800);
    expect(result.vatAmount).toBe(56);
    expect(result.serviceAmount).toBe(80);
    expect(result.total).toBe(936);
    // u1 base=300 (37.5%), u2 base=500 (62.5%) -> 351 and 585
    expect(result.shares.u1).toBe(351);
    expect(result.shares.u2).toBe(585);
  });

  it("nets cross-group debts and builds minimal reverse settlement entries", () => {
    const ledger: LedgerEntry[] = [
      {
        id: "l1",
        groupId: "g1",
        fromId: "me",
        toId: "friend",
        amount: 650,
        kind: "bill",
        createdAt: "2026-12-18T01:00:00Z",
      },
      {
        id: "l2",
        groupId: "g2",
        fromId: "friend",
        toId: "me",
        amount: 200,
        kind: "bill",
        createdAt: "2026-12-18T02:00:00Z",
      },
    ];

    const pairs = pairBalances(ledger, "me");
    expect(pairs).toEqual([{ memberId: "friend", amount: -450 }]);

    const summary = debtSummary(pairs);
    expect(summary).toEqual({ owedToYou: 0, youOwe: 450 });
    expect(groupNet(ledger, "g1", "me")).toBe(-650);

    let seq = 0;
    const settled = buildSettlementEntries({
      ledger,
      meId: "me",
      otherId: "friend",
      amount: 450,
      groupIds: ["g1", "g2"],
      createdAt: "2026-12-18T03:00:00Z",
      makeId: () => `s-${++seq}`,
    });

    expect(settled.settled).toBe(450);
    expect(settled.entries).toHaveLength(1);
    expect(settled.entries[0]).toMatchObject({
      groupId: "g1",
      fromId: "friend",
      toId: "me",
      amount: 450,
      kind: "settlement",
    });

    const after = pairBalances([...ledger, ...settled.entries], "me");
    expect(after).toEqual([]);
  });

  it("keeps separate bills to the same friend unmerged and settles per bill", () => {
    const ledger: LedgerEntry[] = [
      {
        id: "l-b1",
        groupId: "g1",
        fromId: "me",
        toId: "friend",
        amount: 360,
        kind: "bill",
        billId: "bill-360",
        createdAt: "2026-12-18T01:00:00Z",
      },
      {
        id: "l-b2",
        groupId: "g1",
        fromId: "me",
        toId: "friend",
        amount: 1,
        kind: "bill",
        billId: "bill-1",
        createdAt: "2026-12-18T02:00:00Z",
      },
    ];

    const debts = billDebts(ledger, "me");
    expect(debts).toHaveLength(2);
    expect(debts.map((d) => ({ billId: d.billId, amount: d.amount }))).toEqual([
      { billId: "bill-1", amount: -1 },
      { billId: "bill-360", amount: -360 },
    ]);
    expect(debtSummary(debts)).toEqual({ owedToYou: 0, youOwe: 361 });

    // Settle only the 1-baht bill
    const settleOne = buildBillSettlementEntry({
      debt: debts[0],
      meId: "me",
      amount: 1,
      createdAt: "2026-12-18T03:00:00Z",
      makeId: () => "s-1",
    });
    expect(settleOne.settled).toBe(1);
    expect(settleOne.entries[0]?.billId).toBe("bill-1");

    const afterOne = billDebts([...ledger, ...settleOne.entries], "me");
    expect(afterOne).toHaveLength(1);
    expect(afterOne[0]).toMatchObject({
      billId: "bill-360",
      amount: -360,
      originalAmount: 360,
    });

    // Partial settlement on the 360-baht bill
    const partial = buildBillSettlementEntry({
      debt: afterOne[0],
      meId: "me",
      amount: 200,
      createdAt: "2026-12-18T04:00:00Z",
      makeId: () => "s-2",
    });
    const afterPartial = billDebts(
      [...ledger, ...settleOne.entries, ...partial.entries],
      "me",
    );
    expect(afterPartial).toHaveLength(1);
    expect(afterPartial[0]).toMatchObject({
      billId: "bill-360",
      amount: -160,
      originalAmount: 360,
    });
  });

  it("reports per-member payment statuses (payer, paid, partial, unpaid) for a bill", () => {
    const bill: Bill = {
      id: "b-1",
      groupId: "g1",
      title: "หมูกระทะ",
      icon: "restaurant",
      paidById: "u-payer",
      createdAt: "2026-12-18T01:00:00Z",
      items: [],
      splitMode: "equal",
      participantIds: ["u-payer", "u-paid", "u-partial", "u-unpaid"],
      vatPercent: 0,
      servicePercent: 0,
      subtotal: 1200,
      vatAmount: 0,
      serviceAmount: 0,
      total: 1200,
      shares: {
        "u-payer": 300,
        "u-paid": 300,
        "u-partial": 300,
        "u-unpaid": 300,
      },
      source: "manual",
    };

    const ledger: LedgerEntry[] = [
      {
        id: "l1",
        groupId: "g1",
        fromId: "u-paid",
        toId: "u-payer",
        amount: 300,
        kind: "bill",
        billId: "b-1",
        createdAt: "2026-12-18T01:00:00Z",
      },
      {
        id: "l2",
        groupId: "g1",
        fromId: "u-partial",
        toId: "u-payer",
        amount: 300,
        kind: "bill",
        billId: "b-1",
        createdAt: "2026-12-18T01:00:00Z",
      },
      {
        id: "l3",
        groupId: "g1",
        fromId: "u-unpaid",
        toId: "u-payer",
        amount: 300,
        kind: "bill",
        billId: "b-1",
        createdAt: "2026-12-18T01:00:00Z",
      },
      {
        id: "s1",
        groupId: "g1",
        fromId: "u-payer",
        toId: "u-paid",
        amount: 300,
        kind: "settlement",
        billId: "b-1",
        hasSlip: true,
        slipUrl: "https://example.com/slip-paid.png",
        createdAt: "2026-12-18T02:00:00Z",
      },
      {
        id: "s2",
        groupId: "g1",
        fromId: "u-payer",
        toId: "u-partial",
        amount: 100,
        kind: "settlement",
        billId: "b-1",
        createdAt: "2026-12-18T02:05:00Z",
      },
    ];

    const statuses = billPaymentStatuses(bill, ledger);
    expect(statuses["u-payer"]).toMatchObject({
      status: "payer",
      remaining: 0,
    });
    expect(statuses["u-paid"]).toMatchObject({
      status: "paid",
      paidAmount: 300,
      remaining: 0,
      slipUrl: "https://example.com/slip-paid.png",
    });
    expect(statuses["u-partial"]).toMatchObject({
      status: "partial",
      paidAmount: 100,
      remaining: 200,
    });
    expect(statuses["u-unpaid"]).toMatchObject({
      status: "unpaid",
      paidAmount: 0,
      remaining: 300,
    });
  });
});

