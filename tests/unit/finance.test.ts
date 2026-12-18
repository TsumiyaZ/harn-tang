import { describe, expect, it } from "vitest";
import {
  billDebts,
  buildBillSettlementEntry,
  buildSettlementEntries,
  calculateBill,
  debtSummary,
  groupNet,
  pairBalances,
  splitEvenly,
} from "@/lib/finance";
import type { LedgerEntry } from "@/lib/types";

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
});

