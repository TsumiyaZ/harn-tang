"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ChevronRight,
  ReceiptText,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Icon } from "@/components/ui/icon";
import type { Bill, Group } from "@/lib/types";
import { cn, formatTHB, round2, thb } from "@/lib/utils";

const monthKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  timeZone: "Asia/Bangkok",
});

const shortMonthFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  month: "short",
  year: "2-digit",
  timeZone: "Asia/Bangkok",
});

const longMonthFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

const rowDateFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  day: "numeric",
  month: "short",
  year: "2-digit",
  timeZone: "Asia/Bangkok",
});

const SEGMENT_COLORS = [
  "bg-[#2563eb]",
  "bg-[#0ea5e9]",
  "bg-[#6366f1]",
  "bg-[#14b8a6]",
  "bg-[#f59e0b]",
  "bg-[#ec4899]",
];

interface HistoryItem {
  bill: Bill;
  amount: number;
  group?: Group;
  dateLabel: string;
}

interface MonthBucket {
  key: string;
  shortLabel: string;
  longLabel: string;
  total: number;
  items: HistoryItem[];
}

const MAX_BAR_HEIGHT_PX = 84;
const MIN_BAR_HEIGHT_PX = 14;

export function HistoryPage() {
  const { bills, currentUserId, groupById } = useApp();
  const [groupFilter, setGroupFilter] = useState("all");
  const [selectedMonthKey, setSelectedMonthKey] = useState("");

  // Groups that appear in the user's personal expense history.
  const filterGroups = useMemo(() => {
    const seen = new Map<string, Group>();
    for (const bill of bills) {
      if ((bill.shares[currentUserId] ?? 0) <= 0.004) continue;
      if (seen.has(bill.groupId)) continue;
      const group = groupById(bill.groupId);
      if (group) seen.set(group.id, group);
    }
    return Array.from(seen.values());
  }, [bills, currentUserId, groupById]);

  const effectiveGroupFilter =
    groupFilter === "all" || filterGroups.some((g) => g.id === groupFilter)
      ? groupFilter
      : "all";

  const { months, grandTotal, totalBillCount, maxMonthTotal } = useMemo(() => {
    const bucketMap = new Map<string, MonthBucket>();
    let totalAll = 0;
    let countAll = 0;

    const sortedBills = bills
      .filter((bill) => {
        if ((bill.shares[currentUserId] ?? 0) <= 0.004) return false;
        if (
          effectiveGroupFilter !== "all" &&
          bill.groupId !== effectiveGroupFilter
        ) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    for (const bill of sortedBills) {
      const amount = round2(bill.shares[currentUserId] ?? 0);
      if (amount <= 0.004) continue;

      const date = new Date(bill.createdAt);
      const key = monthKeyFormatter.format(date);
      let bucket = bucketMap.get(key);
      if (!bucket) {
        bucket = {
          key,
          shortLabel: shortMonthFormatter.format(date),
          longLabel: longMonthFormatter.format(date),
          total: 0,
          items: [],
        };
        bucketMap.set(key, bucket);
      }

      bucket.total = round2(bucket.total + amount);
      bucket.items.push({
        bill,
        amount,
        group: groupById(bill.groupId),
        dateLabel: rowDateFormatter.format(date),
      });
      totalAll = round2(totalAll + amount);
      countAll += 1;
    }

    const orderedMonths = Array.from(bucketMap.values()).sort((a, b) =>
      a.key.localeCompare(b.key),
    );
    const maxTotal = orderedMonths.reduce(
      (max, month) => Math.max(max, month.total),
      0,
    );

    return {
      months: orderedMonths,
      grandTotal: totalAll,
      totalBillCount: countAll,
      maxMonthTotal: maxTotal,
    };
  }, [bills, currentUserId, effectiveGroupFilter, groupById]);

  const activeIndex = useMemo(() => {
    if (months.length === 0) return -1;
    const found = months.findIndex((month) => month.key === selectedMonthKey);
    return found >= 0 ? found : months.length - 1;
  }, [months, selectedMonthKey]);

  const activeMonth = activeIndex >= 0 ? months[activeIndex] : null;
  const previousMonth = activeIndex > 0 ? months[activeIndex - 1] : null;

  const trend = useMemo(() => {
    if (!activeMonth || !previousMonth || previousMonth.total <= 0.004) {
      return null;
    }
    const diff = activeMonth.total - previousMonth.total;
    const pct = Math.round((Math.abs(diff) / previousMonth.total) * 100);
    return { diff, pct };
  }, [activeMonth, previousMonth]);

  // Group share breakdown for the active month (shown when >= 2 groups exist).
  const groupBreakdown = useMemo(() => {
    if (!activeMonth || activeMonth.total <= 0.004) return [];
    const totals = new Map<string, { id: string; name: string; amount: number }>();
    for (const item of activeMonth.items) {
      const id = item.bill.groupId;
      const existing = totals.get(id);
      if (existing) {
        existing.amount = round2(existing.amount + item.amount);
      } else {
        totals.set(id, {
          id,
          name: item.group?.name ?? "กลุ่ม",
          amount: item.amount,
        });
      }
    }
    return Array.from(totals.values())
      .sort((a, b) => b.amount - a.amount)
      .map((row, idx) => ({
        ...row,
        percent: Math.round((row.amount / activeMonth.total) * 100),
        colorClass: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
      }));
  }, [activeMonth]);

  const avgPerBill =
    activeMonth && activeMonth.items.length > 0
      ? round2(activeMonth.total / activeMonth.items.length)
      : 0;

  return (
    <AppShell>
      <AppHeader variant="brand" active="history" />

      <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 md:space-y-6 md:px-8 md:py-8">
        {/* Page Header + Optional Group Filter */}
        <header className="animate-fade-up flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-label-md font-medium text-text-muted">
              สรุปการใช้จ่ายส่วนตัว
            </p>
            <h1 className="mt-0.5 text-headline-lg text-text-primary">
              ประวัติค่าใช้จ่าย
            </h1>
          </div>

          {filterGroups.length > 1 && (
            <div
              role="tablist"
              aria-label="กรองตามกลุ่ม"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveGroupFilter === "all"}
                onClick={() => setGroupFilter("all")}
                className={cn(
                  "press ring-focus h-8 rounded-full px-3 text-label-sm font-medium transition-colors",
                  effectiveGroupFilter === "all"
                    ? "bg-text-primary text-surface"
                    : "border border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:text-text-primary",
                )}
              >
                ทุกกลุ่ม
              </button>
              {filterGroups.map((group) => {
                const selected = effectiveGroupFilter === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setGroupFilter(group.id)}
                    className={cn(
                      "press ring-focus inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-label-sm font-medium transition-colors",
                      selected
                        ? "bg-primary-fixed text-primary ring-1 ring-primary/30"
                        : "border border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:text-text-primary",
                    )}
                  >
                    <GroupAvatar
                      emoji={group.emoji}
                      imageUrl={group.imageUrl}
                      name={group.name}
                      size="xs"
                      className="h-4 w-4 rounded-md text-[10px]"
                    />
                    <span className="max-w-[96px] truncate">{group.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {months.length === 0 || !activeMonth ? (
          <section className="animate-fade-up flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface-container-lowest px-6 py-16 text-center shadow-soft">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-fixed text-primary">
              <ReceiptText className="h-6 w-6" strokeWidth={1.75} />
            </span>
            <p className="mt-4 text-title-md font-semibold text-text-primary">
              ยังไม่มีประวัติค่าใช้จ่าย
            </p>
            <p className="mt-1 max-w-xs text-body-md text-text-muted">
              เมื่อมีบิลที่คุณร่วมหารกับเพื่อน ระบบจะสรุปยอดและกราฟรายเดือนให้ที่นี่โดยอัตโนมัติ
            </p>
            <div className="mt-5">
              <Link href="/groups">
                <Button size="sm">ไปที่กลุ่มของฉัน</Button>
              </Link>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left: Overview Stats + Interactive Capsule Chart Card */}
            <section
              aria-label="ภาพรวมและกราฟรายเดือน"
              className="animate-fade-up space-y-3.5 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 shadow-soft md:p-5 lg:sticky lg:top-20 lg:col-span-5"
            >
              {/* Active Month KPI Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-label-sm font-medium text-text-muted">
                    ยอดส่วนของคุณ · {activeMonth.longLabel}
                  </p>
                  <p className="money tabular-nums mt-0.5 text-headline-lg font-bold tracking-tight text-text-primary md:text-display-lg-mobile">
                    {thb(activeMonth.total)}
                  </p>
                </div>

                {trend && (
                  <span
                    className={cn(
                      "money tabular-nums mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      trend.diff > 0.004
                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        : trend.diff < -0.004
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-surface-container-low text-text-muted",
                    )}
                  >
                    {trend.diff > 0.004 ? (
                      <TrendingUp className="h-3 w-3" strokeWidth={2} />
                    ) : trend.diff < -0.004 ? (
                      <TrendingDown className="h-3 w-3" strokeWidth={2} />
                    ) : null}
                    {trend.pct === 0
                      ? "เท่าเดือนก่อน"
                      : `${trend.diff > 0 ? "+" : "-"}${trend.pct}%`}
                  </span>
                )}
              </div>

              {/* Compact Secondary Metrics Strip */}
              <div className="grid grid-cols-2 divide-x divide-border-subtle/80 rounded-xl bg-surface-container-low/75 py-2">
                <div className="px-3">
                  <p className="text-[11px] text-text-muted">
                    สะสมทั้งหมด ({totalBillCount} บิล)
                  </p>
                  <p className="money tabular-nums mt-0.5 text-label-lg font-semibold text-text-primary">
                    {thb(grandTotal)}
                  </p>
                </div>
                <div className="px-3">
                  <p className="text-[11px] text-text-muted">เฉลี่ยต่อบิลเดือนนี้</p>
                  <p className="money tabular-nums mt-0.5 text-label-lg font-semibold text-text-primary">
                    {thb(avgPerBill)}
                  </p>
                </div>
              </div>

              {/* Compact Interactive Capsule Bar Chart */}
              <div className="overflow-x-auto pb-0.5 pt-1">
                <div className="relative flex min-w-fit items-end gap-2.5">
                  {/* Subtle dashed reference lines aligned with bar track */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[26px] flex h-[84px] flex-col justify-between"
                  >
                    <div className="border-t border-dashed border-border-subtle/60" />
                    <div className="border-t border-dashed border-border-subtle/45" />
                    <div className="border-t border-border-subtle/80" />
                  </div>

                  {months.map((month) => {
                    const isSelected = month.key === activeMonth.key;
                    const ratio =
                      maxMonthTotal > 0 ? month.total / maxMonthTotal : 0;
                    const barHeight = Math.max(
                      MIN_BAR_HEIGHT_PX,
                      Math.round(ratio * MAX_BAR_HEIGHT_PX),
                    );

                    return (
                      <button
                        key={month.key}
                        type="button"
                        onClick={() => setSelectedMonthKey(month.key)}
                        aria-pressed={isSelected}
                        className="group relative z-10 flex w-[58px] shrink-0 flex-col items-center focus-visible:outline-none"
                      >
                        <div className="mb-1.5 flex h-5 items-center">
                          <span
                            className={cn(
                              "money tabular-nums transition-all",
                              isSelected
                                ? "rounded-full bg-text-primary px-2 py-0.5 text-[10px] font-semibold leading-none text-surface shadow-soft"
                                : "text-[11px] font-medium text-text-muted group-hover:text-text-primary",
                            )}
                          >
                            {formatTHB(month.total)}
                          </span>
                        </div>

                        <div className="flex h-[84px] w-full items-end justify-center">
                          <div
                            style={{ height: `${barHeight}px` }}
                            className={cn(
                              "w-7 rounded-t-lg rounded-b-sm transition-all duration-300",
                              isSelected
                                ? "bg-gradient-to-t from-[#2563eb] to-[#60a5fa] shadow-[0_4px_12px_rgba(37,99,235,0.24)]"
                                : "bg-surface-container group-hover:bg-primary/30 dark:bg-surface-container-low dark:group-hover:bg-primary/35",
                            )}
                          />
                        </div>

                        <span
                          className={cn(
                            "mt-2 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] transition-colors",
                            isSelected
                              ? "bg-primary-fixed font-semibold text-primary"
                              : "font-medium text-text-muted group-hover:text-text-primary",
                          )}
                        >
                          {month.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Group Spending Split Bar (shown when month spans >= 2 groups) */}
              {groupBreakdown.length > 1 && (
                <div className="space-y-2 border-t border-border-subtle/80 pt-3">
                  <p className="text-label-sm font-semibold text-text-muted">
                    สัดส่วนตามกลุ่มในเดือนนี้
                  </p>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-container-low">
                    {groupBreakdown.map((seg) => (
                      <div
                        key={seg.id}
                        style={{ width: `${Math.max(seg.percent, 4)}%` }}
                        className={cn("h-full transition-all", seg.colorClass)}
                        title={`${seg.name}: ${thb(seg.amount)} (${seg.percent}%)`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-label-sm">
                    {groupBreakdown.map((seg) => (
                      <span
                        key={seg.id}
                        className="inline-flex items-center gap-1.5 text-on-surface-variant"
                      >
                        <span
                          aria-hidden="true"
                          className={cn("h-2 w-2 rounded-full", seg.colorClass)}
                        />
                        <span className="max-w-[110px] truncate font-medium text-text-primary">
                          {seg.name}
                        </span>
                        <span className="money tabular-nums text-text-muted">
                          {thb(seg.amount)} ({seg.percent}%)
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Right: Selected Month Bill Timeline Card */}
            <section
              aria-label={`รายการบิลเดือน ${activeMonth.longLabel}`}
              className="animate-fade-up space-y-3 lg:col-span-7"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-title-md font-semibold text-text-primary">
                    รายการเดือน{activeMonth.longLabel}
                  </h2>
                  <span className="money tabular-nums rounded-full bg-surface-container-low px-2 py-0.5 text-label-sm font-medium text-text-muted">
                    {activeMonth.items.length} บิล
                  </span>
                </div>
                <span className="money tabular-nums text-label-lg font-semibold text-primary">
                  รวม {thb(activeMonth.total)}
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest shadow-soft">
                <ul className="divide-y divide-border-subtle/80">
                  {activeMonth.items.map((item) => (
                    <li key={item.bill.id}>
                      <Link
                        href={`/bills/${item.bill.id}`}
                        className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-surface-container-low/60 md:px-5"
                      >
                        {/* Bill Event Thumbnail or Category Icon */}
                        {item.bill.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.bill.imageUrl}
                            alt=""
                            loading="lazy"
                            className="h-11 w-11 shrink-0 rounded-xl border border-border-subtle/70 object-cover"
                          />
                        ) : (
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary">
                            <Icon name={item.bill.icon || "receipt_long"} size={20} />
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-title-md font-semibold text-text-primary transition-colors group-hover:text-primary">
                            {item.bill.title}
                          </p>
                          <p className="mt-0.5 truncate text-label-md text-text-muted">
                            {item.dateLabel}
                            {item.group ? ` · ${item.group.name}` : ""}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="money tabular-nums text-title-md font-semibold text-text-primary">
                            {thb(item.amount)}
                          </p>
                          {item.bill.total > item.amount + 0.004 && (
                            <p className="money tabular-nums text-[11px] text-text-muted">
                              จาก {thb(item.bill.total)}
                            </p>
                          )}
                        </div>

                        <ChevronRight
                          className="hidden h-4 w-4 shrink-0 text-text-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-primary sm:block"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        )}
      </main>
    </AppShell>
  );
}
