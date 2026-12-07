"use client";

import { useMemo, useRef, useState } from "react";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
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
      <AppHeader
        variant="brand"
        active="debts"
        showDesktopNav
        showNotifications
      />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-8 pt-5 md:pt-7">
        <section className="flex items-end justify-between gap-3">
          <div>
            <p className="text-label-md font-semibold uppercase tracking-[0.14em] text-primary">
              ภาพรวมหนี้ของคุณ
            </p>
            <h1 className="mt-1 text-headline-md text-text-primary md:text-headline-lg">
              ยอดหนี้ & การเคลียร์ยอด
            </h1>
            <p className="mt-0.5 text-body-md text-on-surface-variant">
              รวมทุกกลุ่มแล้วหักลบให้เหลือยอดเดียวต่อคน
            </p>
          </div>
          <span className="hidden items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-3 py-2 text-label-md font-medium text-on-surface-variant sm:flex">
            <Icon name="auto_awesome" size={16} className="text-primary" />
            หักลบหนี้อัตโนมัติ
          </span>
        </section>

        <section
          aria-label="สรุปยอดหนี้ทั้งหมด"
          className="grid grid-cols-2 gap-3 md:gap-4"
        >
          <div className="flex flex-col justify-between rounded-2xl border border-owed-to-you/25 bg-owed-to-you/10 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-label-md text-on-surface-variant">
                ยอดที่เพื่อนติดคุณ
              </span>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-owed-to-you/20 text-owed-to-you">
                <Icon name="arrow_downward" size={16} />
              </span>
            </div>
            <p className="money text-display-lg-mobile font-bold text-owed-to-you md:text-headline-lg">
              +{thb(summary.owedToYou, { decimals: summary.owedToYou % 1 !== 0 })}
            </p>
          </div>
          <div className="flex flex-col justify-between rounded-2xl border border-you-owe/25 bg-you-owe/10 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-label-md text-on-surface-variant">
                ยอดที่คุณติดเพื่อน
              </span>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-you-owe/20 text-you-owe">
                <Icon name="arrow_upward" size={16} />
              </span>
            </div>
            <p className="money text-display-lg-mobile font-bold text-you-owe md:text-headline-lg">
              -{thb(summary.youOwe, { decimals: summary.youOwe % 1 !== 0 })}
            </p>
          </div>
        </section>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
          <button
            type="button"
            onClick={() => setDebtFilter("all")}
            className={cn(
              "press flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-label-md font-semibold transition-all",
              debtFilter === "all"
                ? "border-primary-container bg-primary-fixed text-primary"
                : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:bg-surface-card",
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
                  "press flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-label-md font-semibold transition-all",
                  debtFilter === group.id
                    ? "border-primary-container bg-primary-fixed text-primary"
                    : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:bg-surface-card",
                )}
              >
                <span>{group.emoji}</span>
                <span className="max-w-[130px] truncate">{group.name}</span>
              </button>
            ))}
        </div>

        {pairs.length === 0 ? (
          <section className="flex flex-col items-center rounded-2xl border border-dashed border-border-subtle bg-surface-container-lowest px-6 py-14 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-owed-to-you/10 text-owed-to-you">
              <Icon name="check_circle" size={28} filled />
            </span>
            <h2 className="mt-3 text-title-md font-semibold text-text-primary">
              ไม่มีหนี้ค้างใน{activeGroup ? ` "${activeGroup.name}"` : "ทุกกลุ่ม"}
            </h2>
            <p className="mt-1 text-body-md text-on-surface-variant">
              ทุกยอดเคลียร์ครบแล้ว ไม่ต้องโอนเพิ่ม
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
                  สรุปยอดหนี้รายบุคคล
                </h2>
                <span className="text-label-md text-on-surface-variant">
                  {pairs.length} รายการ
                </span>
              </div>

              <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface-card">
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
                        "flex w-full items-center justify-between gap-3 p-4 text-left transition-colors",
                        active
                          ? "bg-surface-container-low"
                          : "bg-surface-container-lowest hover:bg-surface-container-low/60",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "grid h-11 w-11 shrink-0 place-items-center rounded-full text-title-md font-semibold",
                            owesMe
                              ? "bg-owed-to-you/15 text-owed-to-you"
                              : "bg-you-owe/15 text-you-owe",
                          )}
                        >
                          {member.initial}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-title-md font-semibold text-text-primary">
                            {member.name}
                          </p>
                          <p
                            className={cn(
                              "money text-body-md",
                              owesMe ? "text-owed-to-you" : "text-you-owe",
                            )}
                          >
                            {owesMe
                              ? `${member.name} ติดคุณ ${thb(pair.amount, {
                                  decimals: pair.amount % 1 !== 0,
                                })}`
                              : `คุณติด ${member.name} ${thb(-pair.amount, {
                                  decimals: -pair.amount % 1 !== 0,
                                })}`}
                          </p>
                        </div>
                      </div>
                      {owesMe ? (
                        <span className="shrink-0 rounded-xl bg-owed-to-you/10 px-2.5 py-1.5 text-label-md font-semibold text-owed-to-you">
                          รอรับเงิน
                        </span>
                      ) : (
                        <span className="press flex min-h-11 shrink-0 items-center rounded-xl bg-brand-gradient px-3.5 text-label-lg font-semibold text-on-primary shadow-sm">
                          โอนจ่ายหนี้
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-surface-container-lowest px-3.5 py-3 text-label-md text-on-surface-variant">
                <Icon
                  name="lightbulb"
                  size={16}
                  className="mt-0.5 shrink-0 text-primary"
                />
                <p>
                  ถ้า A ติดคุณ 300 และคุณติด B 100 ระบบจะหักลบให้เห็นเฉพาะยอดสุทธิ
                  ต่อคน ลดจำนวนครั้งในการโอน
                </p>
              </div>
            </section>

            <section
              ref={settleRef}
              aria-label="เคลียร์ยอดกับเพื่อน"
              className="lg:col-span-7"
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
            <span className="text-label-md text-on-surface-variant">
              {history.length} รายการ
            </span>
          </div>
          {history.length === 0 ? (
            <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest px-4 py-6 text-center">
              <p className="text-body-md text-on-surface-variant">
                ยังไม่มีประวัติการโอน — ลองเคลียร์ยอดด้านบนดู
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
                    className="flex items-center justify-between gap-3 p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                          iPaid
                            ? "bg-primary-fixed text-primary"
                            : "bg-owed-to-you/10 text-owed-to-you",
                        )}
                      >
                        <Icon
                          name={iPaid ? "call_made" : "call_received"}
                          size={18}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-label-lg font-semibold text-text-primary">
                          {iPaid
                            ? `คุณโอนให้ ${other?.name ?? "เพื่อน"}`
                            : `ได้รับเงินจาก ${other?.name ?? "เพื่อน"}`}
                        </p>
                        <p className="text-label-sm text-text-muted">
                          {relativeDate(entry.createdAt)} ·{" "}
                          {groups.find((group) => group.id === entry.groupId)?.name ??
                            "กลุ่ม"}
                        </p>
                        {entry.hasSlip && (
                          <span className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-owed-to-you/10 px-1.5 py-0.5 text-[11px] font-medium text-owed-to-you">
                            <Icon name="receipt_long" size={12} />
                            แนบสลิปแล้ว
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="money shrink-0 text-label-lg font-semibold text-text-primary">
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
