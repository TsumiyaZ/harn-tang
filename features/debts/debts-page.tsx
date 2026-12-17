"use client";

import { useMemo, useRef, useState } from "react";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Avatar } from "@/components/ui/avatar";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { SettleCard } from "./settle-card";
import type { SettlementSlip } from "@/lib/app-data";
import {
  debtSummary,
  pairBalances,
  settlementHistory,
} from "@/lib/finance";
import { cn, relativeDate, thb } from "@/lib/utils";

export function DebtsPage() {
  const {
    ledger,
    groups,
    memberById,
    currentUserId,
    debtFilter,
    setDebtFilter,
    paymentProfile,
    settleUp,
  } = useApp();
  const toast = useToast();
  const settleRef = useRef<HTMLElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const pairs = useMemo(
    () =>
      pairBalances(
        ledger,
        currentUserId,
        debtFilter === "all" ? undefined : debtFilter,
      ),
    [ledger, currentUserId, debtFilter],
  );

  const summary = useMemo(() => debtSummary(pairs), [pairs]);
  const activePair =
    pairs.find((pair) => pair.memberId === selectedId) ?? pairs[0] ?? null;
  const activeMember = activePair ? memberById(activePair.memberId) : null;
  const activeGroup =
    debtFilter === "all"
      ? undefined
      : groups.find((group) => group.id === debtFilter);
  const history = useMemo(
    () => settlementHistory(ledger, currentUserId).slice(0, 6),
    [ledger, currentUserId],
  );

  function focusSettle(memberId: string) {
    setSelectedId(memberId);
    requestAnimationFrame(() => {
      settleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function handleSettle(amount: number, slip: SettlementSlip | null) {
    if (!activePair) return;
    const pair = activePair;
    const name = activeMember?.name ?? "เพื่อน";
    try {
      const settled = await settleUp(pair.memberId, amount, slip);
      if (settled <= 0.004) {
        toast("ไม่มียอดให้เคลียร์ในกลุ่มนี้แล้ว", "info");
        return;
      }
      toast(
        pair.amount < 0
          ? `บันทึกการจ่าย ${thb(settled)} ให้ ${name} แล้ว`
          : `บันทึกว่าได้รับ ${thb(settled)} จาก ${name} แล้ว`,
        "success",
      );
    } catch {
      toast("บันทึกการชำระหนี้ไม่สำเร็จ กรุณาลองใหม่", "error");
    }
  }

  return (
    <AppShell>
      <AppHeader variant="brand" active="debts" />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <section className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-label-md font-medium text-text-muted">
              ภาพรวมหนี้สุทธิ
            </p>
            <h1 className="mt-0.5 text-headline-lg text-text-primary">
              ยอดหนี้และการเคลียร์ยอด
            </h1>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-border-subtle bg-surface-container-lowest px-3 py-1.5 text-label-sm font-medium text-on-surface-variant sm:inline-flex">
            <Icon name="balance" size={15} className="text-primary" />
            หักลบกลบหนี้อัตโนมัติ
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
            <p className="money mt-2.5 text-display-lg-mobile font-bold text-owed-to-you md:text-display-lg">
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
            <p className="money mt-2.5 text-display-lg-mobile font-bold text-you-owe md:text-display-lg">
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

        {pairs.length === 0 ? (
          <section className="flex flex-col items-center rounded-2xl border border-dashed border-border-subtle bg-surface-container-lowest px-6 py-14 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-owed-to-you/12 text-owed-to-you">
              <Icon name="check_circle" size={24} filled />
            </span>
            <h2 className="mt-3.5 text-title-md font-semibold text-text-primary">
              ไม่มีหนี้ค้างใน
              {activeGroup ? ` "${activeGroup.name}"` : "ทุกกลุ่ม"}
            </h2>
            <p className="mt-1 text-body-md text-text-muted">
              ทุกยอดเคลียร์ครบเรียบร้อยแล้ว
            </p>
          </section>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <section
              aria-labelledby="individual-debts-heading"
              className="space-y-3 lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <h2
                  id="individual-debts-heading"
                  className="text-headline-sm text-text-primary"
                >
                  ยอดหนี้รายบุคคล
                </h2>
                <span className="text-label-md text-text-muted">
                  {pairs.length} คน
                </span>
              </div>

              <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest">
                {pairs.map((pair) => {
                  const member = memberById(pair.memberId);
                  if (!member) return null;
                  const owesMe = pair.amount > 0;
                  const active = activePair?.memberId === pair.memberId;
                  return (
                    <button
                      key={pair.memberId}
                      type="button"
                      onClick={() => focusSettle(pair.memberId)}
                      className={cn(
                        "ring-focus relative flex w-full items-center justify-between gap-3 p-4 text-left transition-colors",
                        active
                          ? "bg-primary-fixed/45"
                          : "bg-surface-container-lowest hover:bg-surface-container-low/60",
                      )}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-[#2563eb] dark:bg-[#3b82f6]"
                        />
                      )}
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar member={member} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-title-md font-semibold text-text-primary">
                            {member.name}
                          </p>
                          <p
                            className={cn(
                              "money mt-0.5 text-label-md font-medium",
                              owesMe ? "text-owed-to-you" : "text-you-owe",
                            )}
                          >
                            {owesMe
                              ? `ติดคุณ ${thb(pair.amount, {
                                  decimals: pair.amount % 1 !== 0,
                                })}`
                              : `คุณติด ${thb(-pair.amount, {
                                  decimals: -pair.amount % 1 !== 0,
                                })}`}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-3 py-1.5 text-label-sm font-semibold",
                          owesMe
                            ? "bg-owed-to-you/12 text-owed-to-you"
                            : "bg-[#2563eb] text-white dark:bg-[#3b82f6]",
                        )}
                      >
                        {owesMe ? "รอรับเงิน" : "จ่ายหนี้"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section
              ref={settleRef}
              aria-label="เคลียร์ยอดกับเพื่อน"
              className="lg:sticky lg:top-6 lg:col-span-7"
            >
              {activePair && activeMember ? (
                <div className="animate-fade-up">
                  <SettleCard
                    key={`${activeMember.id}:${activePair.amount}`}
                    other={activeMember}
                    balance={activePair.amount}
                    groupName={activeGroup?.name}
                    paymentProfile={paymentProfile}
                    onSettle={handleSettle}
                  />
                </div>
              ) : null}
            </section>
          </div>
        )}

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
                          {entry.hasSlip && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-owed-to-you/12 px-2 py-0.5 text-[11px] font-medium text-owed-to-you">
                              <Icon name="receipt_long" size={12} />
                              มีสลิป
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-label-sm text-text-muted">
                          {relativeDate(entry.createdAt)} ·{" "}
                          {groups.find((group) => group.id === entry.groupId)
                            ?.name ?? "กลุ่ม"}
                        </p>
                      </div>
                    </div>
                    <span className="money shrink-0 text-title-md font-semibold text-text-primary">
                      {thb(entry.amount, { decimals: entry.amount % 1 !== 0 })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </AppShell>
  );
}
