"use client";

import { useMemo, useState } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Avatar } from "@/components/ui/avatar";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { SettleCard } from "./settle-card";
import type { SettlementSlip } from "@/lib/app-data";
import {
  billDebts,
  debtSummary,
  settlementHistory,
} from "@/lib/finance";
import { cn, formatShortDate, relativeDate, thb } from "@/lib/utils";

export function DebtsPage() {
  const {
    ledger,
    groups,
    billById,
    groupById,
    memberById,
    currentUserId,
    debtFilter,
    setDebtFilter,
    paymentProfile,
    settleUp,
  } = useApp();
  const toast = useToast();
  const [selectedDebtId, setSelectedDebtId] = useState<string | null>(null);

  const debts = useMemo(
    () =>
      billDebts(
        ledger,
        currentUserId,
        debtFilter === "all" ? undefined : debtFilter,
      ),
    [ledger, currentUserId, debtFilter],
  );

  const summary = useMemo(() => debtSummary(debts), [debts]);
  const activeDebt = selectedDebtId
    ? debts.find((debt) => debt.id === selectedDebtId) ?? null
    : null;
  const activeMember = activeDebt ? memberById(activeDebt.memberId) : null;
  const activeBill = activeDebt ? billById(activeDebt.billId) : null;
  const activeDebtGroup = activeDebt ? groupById(activeDebt.groupId) : undefined;
  const filterGroup =
    debtFilter === "all"
      ? undefined
      : groups.find((group) => group.id === debtFilter);

  const history = useMemo(
    () => settlementHistory(ledger, currentUserId).slice(0, 6),
    [ledger, currentUserId],
  );

  async function handleSettle(amount: number, slip: SettlementSlip | null) {
    if (!activeDebt) return;
    const debt = activeDebt;
    const name = activeMember?.name ?? "เพื่อน";
    const billName = activeBill?.title;
    try {
      const settled = await settleUp(debt.memberId, amount, slip, debt.billId);
      if (settled <= 0.004) {
        toast("บิลนี้เคลียร์ยอดเรียบร้อยแล้ว", "info");
        setSelectedDebtId(null);
        return;
      }
      toast(
        debt.amount < 0
          ? `บันทึกการจ่าย ${thb(settled)}${billName ? ` (${billName})` : ""} ให้ ${name} แล้ว`
          : `บันทึกว่าได้รับ ${thb(settled)}${billName ? ` (${billName})` : ""} จาก ${name} แล้ว`,
        "success",
      );
      setSelectedDebtId(null);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code === "duplicate_slip") {
        toast("สลิปนี้ถูกใช้งานไปแล้ว กรุณาใช้สลิปใหม่", "error");
      } else if (code === "slip_amount_mismatch") {
        toast("ยอดเงินไม่ตรงกับยอดบนสลิปที่ตรวจสอบแล้ว", "error");
      } else if (code === "invalid_slip_verification") {
        toast("ผลตรวจสลิปหมดอายุ กรุณาอัปโหลดสลิปใหม่อีกครั้ง", "error");
      } else {
        toast("บันทึกการชำระหนี้ไม่สำเร็จ กรุณาลองใหม่", "error");
      }
    }
  }

  return (
    <AppShell>
      <AppHeader variant="brand" active="debts" />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-label-md font-medium text-text-muted">
              ภาพรวมยอดค้างชำระ
            </p>
            <h1 className="mt-0.5 text-headline-lg text-text-primary">
              ยอดหนี้และการเคลียร์ยอด
            </h1>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-border-subtle bg-surface-container-lowest px-3 py-1.5 text-label-sm font-medium text-on-surface-variant sm:inline-flex">
            <Icon name="receipt_long" size={15} className="text-primary" />
            แยกยอดชัดเจนตามแต่ละบิล
          </span>
        </section>

        <section
          aria-label="สรุปยอดหนี้ทั้งหมด"
          className="grid grid-cols-2 gap-3.5"
        >
          <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 md:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label-md text-text-muted">
                ยอดที่เพื่อนติดคุณ
              </span>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-owed-to-you/12 text-owed-to-you">
                <Icon name="arrow_downward" size={17} />
              </span>
            </div>
            <p className="money tabular-nums mt-2.5 text-display-lg-mobile font-bold text-owed-to-you md:text-display-lg">
              +{thb(summary.owedToYou, { decimals: summary.owedToYou % 1 !== 0 })}
            </p>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 md:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label-md text-text-muted">
                ยอดที่คุณติดเพื่อน
              </span>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-you-owe/12 text-you-owe">
                <Icon name="arrow_upward" size={17} />
              </span>
            </div>
            <p className="money tabular-nums mt-2.5 text-display-lg-mobile font-bold text-you-owe md:text-display-lg">
              -{thb(summary.youOwe, { decimals: summary.youOwe % 1 !== 0 })}
            </p>
          </div>
        </section>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 md:mx-0 md:flex-wrap md:px-0">
          <button
            type="button"
            onClick={() => setDebtFilter("all")}
            className={cn(
              "press ring-focus inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-label-md font-medium transition-colors md:min-h-9",
              debtFilter === "all"
                ? "border-primary/40 bg-primary-fixed font-semibold text-primary"
                : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:border-outline-variant hover:text-text-primary",
            )}
          >
            <Icon name="apps" size={16} />
            ทุกกลุ่ม
          </button>
          {groups
            .filter((group) => group.memberIds.includes(currentUserId))
            .map((group) => (
              <button
                key={group.id}
                type="button"
                onClick={() => setDebtFilter(group.id)}
                className={cn(
                  "press ring-focus inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-label-md font-medium transition-colors md:min-h-9",
                  debtFilter === group.id
                    ? "border-primary/40 bg-primary-fixed font-semibold text-primary"
                    : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:border-outline-variant hover:text-text-primary",
                )}
              >
                <GroupAvatar
                  emoji={group.emoji}
                  imageUrl={group.imageUrl}
                  name={group.name}
                  size="xs"
                />
                <span className="max-w-[140px] truncate">{group.name}</span>
              </button>
            ))}
        </div>

        <section
          aria-labelledby="bill-debts-heading"
          className="space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2
                id="bill-debts-heading"
                className="text-headline-sm text-text-primary"
              >
                รายการค้างชำระแยกตามบิล
              </h2>
              {debts.length > 0 && (
                <p className="mt-0.5 text-label-sm text-text-muted">
                  แตะที่แต่ละบิลเพื่อเปิด QR Code และยืนยันการโอนแยกบิล
                </p>
              )}
            </div>
            <span className="money tabular-nums text-label-md text-text-muted">
              {debts.length} บิล
            </span>
          </div>

          {debts.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-border-subtle bg-surface-container-lowest px-6 py-14 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-owed-to-you/12 text-owed-to-you">
                <Icon name="check_circle" size={24} filled />
              </span>
              <h3 className="mt-3.5 text-title-md font-semibold text-text-primary">
                ไม่มีหนี้ค้างใน
                {filterGroup ? ` "${filterGroup.name}"` : "ทุกกลุ่ม"}
              </h3>
              <p className="mt-1 text-body-md text-text-muted">
                ทุกยอดเคลียร์ครบเรียบร้อยแล้ว
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {debts.map((debt, index) => {
                const member = memberById(debt.memberId);
                if (!member) return null;
                const bill = billById(debt.billId);
                const group = groupById(debt.groupId);
                const owesMe = debt.amount > 0;
                const absAmount = Math.abs(debt.amount);
                const isPartiallyPaid =
                  debt.originalAmount - absAmount > 0.004;

                return (
                  <button
                    key={debt.id}
                    type="button"
                    onClick={() => setSelectedDebtId(debt.id)}
                    style={{ animationDelay: `${Math.min(index, 6) * 30}ms` }}
                    className="card-hover press ring-focus animate-fade-up flex flex-col justify-between gap-3.5 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 text-left"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-title-md font-semibold text-text-primary">
                            {bill?.title ?? "ค่าใช้จ่าย"}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate text-label-sm text-text-muted">
                          {group?.name ?? "กลุ่ม"} · {formatShortDate(debt.createdAt)}
                        </p>
                      </div>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-container-low text-primary">
                        <Icon name="qr_code_2" size={19} />
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Avatar member={member} size="xs" />
                      <p className="truncate text-label-md text-on-surface-variant">
                        <span className="font-medium text-text-primary">
                          {member.name}
                        </span>
                        {" · "}
                        {owesMe ? "เพื่อนติดคุณ" : "คุณติดเพื่อน"}
                      </p>
                    </div>

                    <div className="flex items-end justify-between gap-2 border-t border-border-subtle/80 pt-3">
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "money tabular-nums text-headline-md font-bold",
                            owesMe ? "text-owed-to-you" : "text-you-owe",
                          )}
                        >
                          {owesMe ? "+" : "-"}
                          {thb(absAmount, { decimals: absAmount % 1 !== 0 })}
                        </p>
                        {isPartiallyPaid && (
                          <p className="money tabular-nums text-[11px] text-text-muted">
                            คงเหลือจาก{" "}
                            {thb(debt.originalAmount, {
                              decimals: debt.originalAmount % 1 !== 0,
                            })}
                          </p>
                        )}
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-label-sm font-semibold",
                          owesMe
                            ? "bg-owed-to-you/12 text-owed-to-you"
                            : "bg-[#2563eb] text-white dark:bg-[#3b82f6]",
                        )}
                      >
                        {owesMe ? "รอรับเงิน" : "จ่ายหนี้"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-headline-sm text-text-primary">
              ประวัติการโอนล่าสุด
            </h2>
            <span className="text-label-md text-text-muted">
              {history.length} รายการ
            </span>
          </div>
          {history.length === 0 ? (
            <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest px-4 py-8 text-center">
              <p className="text-body-md text-text-muted">
                ยังไม่มีประวัติการโอน — เคลียร์ยอดด้านบนแล้วรายการจะแสดงที่นี่
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest">
              {history.map((entry) => {
                const iPaid = entry.toId === currentUserId;
                const otherId = iPaid ? entry.fromId : entry.toId;
                const other = memberById(otherId);
                const settledBill = entry.billId
                  ? billById(entry.billId)
                  : undefined;
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 p-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                          iPaid
                            ? "bg-primary-fixed text-primary"
                            : "bg-owed-to-you/12 text-owed-to-you",
                        )}
                      >
                        <Icon
                          name={iPaid ? "call_made" : "call_received"}
                          size={18}
                        />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-label-lg font-semibold text-text-primary">
                            {iPaid
                              ? `คุณโอนให้ ${other?.name ?? "เพื่อน"}`
                              : `ได้รับเงินจาก ${other?.name ?? "เพื่อน"}`}
                          </p>
                          {entry.verificationMethod === "checkslips" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-owed-to-you/12 px-2 py-0.5 text-[11px] font-medium text-owed-to-you">
                              <ShieldCheck className="h-3 w-3" strokeWidth={2} />
                              ยืนยันสลิปแล้ว
                            </span>
                          ) : entry.verificationMethod === "vision_ai" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary-fixed px-2 py-0.5 text-[11px] font-medium text-primary">
                              <Sparkles className="h-3 w-3" strokeWidth={2} />
                              ตรวจสลิป AI
                            </span>
                          ) : entry.hasSlip ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-owed-to-you/12 px-2 py-0.5 text-[11px] font-medium text-owed-to-you">
                              <Icon name="receipt_long" size={12} />
                              มีสลิป
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-label-sm text-text-muted">
                          {settledBill ? `${settledBill.title} · ` : ""}
                          {relativeDate(entry.createdAt)} ·{" "}
                          {groups.find((group) => group.id === entry.groupId)
                            ?.name ?? "กลุ่ม"}
                        </p>
                      </div>
                    </div>
                    <span className="money tabular-nums shrink-0 text-title-md font-semibold text-text-primary">
                      {thb(entry.amount, { decimals: entry.amount % 1 !== 0 })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <Modal
        open={Boolean(activeDebt && activeMember)}
        onClose={() => setSelectedDebtId(null)}
        size="md"
        eyebrow={
          activeDebtGroup ? `${activeDebtGroup.name} · ชำระค่าบิล` : "ชำระค่าบิล"
        }
        title={activeBill?.title ?? "ชำระหนี้"}
        description={
          activeDebt && activeMember
            ? activeDebt.amount < 0
              ? `โอนจ่ายให้ ${activeMember.name}`
              : `รับเงินจาก ${activeMember.name}`
            : undefined
        }
      >
        {activeDebt && activeMember ? (
          <SettleCard
            key={`${activeDebt.id}:${activeDebt.amount}`}
            other={activeMember}
            balance={activeDebt.amount}
            billId={activeDebt.billId}
            groupName={activeDebtGroup?.name}
            paymentProfile={paymentProfile}
            onSettle={handleSettle}
            embedded
          />
        ) : null}
      </Modal>
    </AppShell>
  );
}
