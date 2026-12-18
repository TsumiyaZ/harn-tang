"use client";

import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { billPaymentStatuses } from "@/lib/finance";
import type { Bill } from "@/lib/types";
import { cn, formatDateTime, thb } from "@/lib/utils";

const splitModeLabel = {
  equal: "หารเท่ากัน",
  exact: "ระบุยอดแต่ละคน",
  itemized: "หารตามรายการ",
} as const;

const statusOrder = {
  payer: 0,
  unpaid: 1,
  partial: 2,
  paid: 3,
} as const;

export function BillDetailPage({
  params,
}: {
  params: Promise<{ billId: string }>;
}) {
  const { billId } = use(params);
  const { billById, loading } = useApp();
  const bill = billById(billId);

  if (loading) return <PageSkeleton label="กำลังเปิดรายละเอียดบิล..." />;
  if (!bill) return <MissingBill />;
  return (
    <AppShell>
      <BillDetail bill={bill} />
    </AppShell>
  );
}

function MissingBill() {
  const router = useRouter();
  return (
    <div className="grid min-h-dvh place-items-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant">
          <Icon name="receipt_long" size={24} />
        </span>
        <h1 className="mt-3 text-headline-sm text-text-primary">ไม่พบบิลนี้</h1>
        <p className="mt-1 text-body-md text-text-muted">
          บิลอาจถูกลบ หรือลิงก์ไม่ถูกต้อง
        </p>
        <Button className="mt-5" fullWidth onClick={() => router.push("/groups")}>
          กลับไปหน้ากลุ่ม
        </Button>
      </div>
    </div>
  );
}

function BillDetail({ bill }: { bill: Bill }) {
  const router = useRouter();
  const {
    groupById,
    memberById,
    currentUserId,
    members,
    ledger,
    setDebtFilter,
  } = useApp();
  const toast = useToast();
  const [shared, setShared] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [viewingSlip, setViewingSlip] = useState<{
    url: string;
    memberName: string;
    amount: number;
  } | null>(null);

  const group = groupById(bill.groupId);
  const payer = memberById(bill.paidById);
  const isPayer = bill.paidById === currentUserId;

  const statuses = useMemo(
    () => billPaymentStatuses(bill, ledger),
    [bill, ledger],
  );

  const participantRows = useMemo(() => {
    return Object.values(statuses)
      .map((entry) => {
        const member = memberById(entry.memberId);
        return member ? { member, ...entry } : null;
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .sort((a, b) => {
        const orderDiff = statusOrder[a.status] - statusOrder[b.status];
        if (orderDiff !== 0) return orderDiff;
        return a.member.name.localeCompare(b.member.name, "th");
      });
  }, [statuses, memberById]);

  const myStatus = statuses[currentUserId];
  const myDueForBill = !isPayer && myStatus ? myStatus.remaining : 0;

  const debtors = participantRows.filter((row) => row.status !== "payer");
  const paidCount = debtors.filter((row) => row.status === "paid").length;
  const unpaidCount = debtors.length - paidCount;
  const allPaid = debtors.length > 0 && paidCount === debtors.length;
  const progressPercent =
    debtors.length > 0 ? Math.round((paidCount / debtors.length) * 100) : 100;

  const hasItemsOrTax =
    bill.items.length > 0 || bill.vatAmount > 0 || bill.serviceAmount > 0;
  const equalPerPerson =
    bill.splitMode === "equal" &&
    bill.items.length === 0 &&
    participantRows.length > 0
      ? bill.total / participantRows.length
      : null;

  async function shareBill() {
    const url = `${window.location.origin}/bills/${bill.id}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: `${bill.title} · หารตังค์`,
          text: `สรุปบิล "${bill.title}" ยอดรวม ${thb(bill.total)}`,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      toast("คัดลอกลิงก์บิลแล้ว");
      setTimeout(() => setShared(false), 1800);
    } catch {
      // user cancelled the share sheet
    }
  }

  function goSettle() {
    setDebtFilter(bill.groupId);
    router.push("/debts");
  }

  return (
    <div className="min-h-dvh bg-surface pb-10">
      <AppHeader
        variant="back"
        title="รายละเอียดบิล"
        subtitle={group?.name}
        backHref={group ? `/groups/${group.id}` : "/groups"}
        showBackButton
        actions={
          <div className="flex items-center gap-0.5">
            {isPayer && (
              <IconButton
                icon="edit"
                label="แก้ไขบิล"
                onClick={() => router.push(`/bills/${bill.id}/edit`)}
              />
            )}
            <IconButton
              icon={shared ? "check" : "share"}
              label="แชร์บิล"
              onClick={shareBill}
              className={shared ? "text-owed-to-you" : undefined}
            />
          </div>
        }
      />

      <main className="mx-auto w-full max-w-5xl px-4 py-5 md:px-8 md:py-7">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Left: Bill Overview + Optional Items */}
          <div className="space-y-5 lg:col-span-7">
            <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest">
              {bill.imageUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoOpen(true)}
                  aria-label="ขยายรูปเหตุการณ์"
                  className="press ring-focus group relative block w-full overflow-hidden border-b border-border-subtle bg-surface-container-low"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bill.imageUrl}
                    alt={`รูปเหตุการณ์ ${bill.title}`}
                    className="h-48 w-full object-cover transition-transform duration-300 group-hover:scale-[1.01] sm:h-56"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/60 text-white opacity-85 backdrop-blur-sm transition-opacity group-hover:opacity-100"
                  >
                    <Icon name="zoom_in" size={17} />
                  </span>
                </button>
              )}

              <div className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {!bill.imageUrl && (
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary">
                        <Icon name={bill.icon} size={22} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="truncate text-headline-md font-bold text-text-primary">
                          {bill.title}
                        </h2>
                        {bill.source === "ai" && (
                          <span className="shrink-0 rounded-full bg-primary-fixed px-2 py-0.5 text-[11px] font-semibold text-primary">
                            AI
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-label-sm text-text-muted">
                        {formatDateTime(bill.createdAt)} ·{" "}
                        {splitModeLabel[bill.splitMode]}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Total + Payer Row */}
                <div className="flex flex-wrap items-end justify-between gap-3 border-t border-border-subtle/80 pt-4">
                  <div>
                    <p className="money tabular-nums text-display-lg-mobile font-bold text-text-primary md:text-display-lg">
                      {thb(bill.total, { decimals: bill.total % 1 !== 0 })}
                    </p>
                    {equalPerPerson !== null && (
                      <p className="money tabular-nums mt-0.5 text-label-sm text-text-muted">
                        หาร {participantRows.length} คน · คนละ{" "}
                        {thb(equalPerPerson, {
                          decimals: equalPerPerson % 1 !== 0,
                        })}
                      </p>
                    )}
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-on-surface-variant">
                    {payer && <Avatar member={payer} size="xs" />}
                    <span className="text-label-sm font-semibold">
                      {payer?.name ?? "เพื่อน"} สำรองจ่าย
                    </span>
                  </div>
                </div>

                {/* Overall Bill Payment Progress */}
                {debtors.length > 0 && (
                  <div className="space-y-2 rounded-xl bg-surface-container-low/75 px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2 text-label-sm">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-semibold",
                          allPaid ? "text-owed-to-you" : "text-text-primary",
                        )}
                      >
                        {allPaid ? (
                          <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                        ) : (
                          <Clock
                            className="h-4 w-4 text-primary"
                            strokeWidth={2}
                          />
                        )}
                        {allPaid
                          ? "จ่ายครบทุกคนแล้ว"
                          : `จ่ายแล้ว ${paidCount}/${debtors.length} คน`}
                      </span>
                      {!allPaid && (
                        <span className="money tabular-nums font-medium text-you-owe">
                          รอโอน {unpaidCount} คน
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
                      <div
                        style={{ width: `${progressPercent}%` }}
                        className={cn(
                          "h-full rounded-full transition-all duration-300",
                          allPaid ? "bg-owed-to-you" : "bg-primary",
                        )}
                      />
                    </div>
                  </div>
                )}

                {bill.note && (
                  <div className="flex items-start gap-2 rounded-xl bg-surface-container-low/65 px-3.5 py-2.5">
                    <Icon
                      name="sticky_note_2"
                      size={16}
                      className="mt-0.5 shrink-0 text-text-muted"
                    />
                    <p className="text-body-md leading-relaxed text-on-surface-variant">
                      {bill.note}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Items & Tax Breakdown (shown only when itemized/taxed) */}
            {hasItemsOrTax && (
              <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest p-5">
                <div className="flex items-center justify-between gap-2 pb-3.5">
                  <h3 className="text-headline-sm text-text-primary">
                    รายการในบิล
                  </h3>
                  <span className="text-label-sm text-text-muted">
                    {bill.items.length} รายการ
                  </span>
                </div>

                {bill.items.length > 0 && (
                  <div className="divide-y divide-border-subtle">
                    {bill.items.map((item) => {
                      const amount = item.quantity * item.unitPrice;
                      const itemMembers = members.filter((member) =>
                        item.participantIds.includes(member.id),
                      );
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-title-md font-semibold text-text-primary">
                              {item.name}
                              {item.quantity > 1 && (
                                <span className="ml-1.5 text-label-sm font-medium text-text-muted">
                                  ×{item.quantity}
                                </span>
                              )}
                            </p>
                            <div className="mt-1 flex items-center gap-2">
                              <AvatarStack
                                members={itemMembers}
                                max={4}
                                size="xs"
                              />
                              <span className="text-label-sm text-text-muted">
                                {itemMembers.length > 0
                                  ? `${itemMembers.length} คน`
                                  : "ยังไม่เลือกคนหาร"}
                              </span>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="money tabular-nums text-title-md font-semibold text-text-primary">
                              {thb(amount, { decimals: amount % 1 !== 0 })}
                            </p>
                            {itemMembers.length > 0 && (
                              <p className="money tabular-nums text-label-sm text-text-muted">
                                {thb(amount / itemMembers.length, {
                                  decimals:
                                    (amount / itemMembers.length) % 1 !== 0,
                                })}
                                /คน
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {(bill.vatAmount > 0 || bill.serviceAmount > 0) && (
                  <div className="mt-3.5 space-y-1.5 border-t border-dashed border-border-subtle pt-3.5">
                    <Row label="ยอดอาหาร/สินค้า" value={bill.subtotal} />
                    {bill.vatAmount > 0 && (
                      <Row
                        label={`VAT ${bill.vatPercent}%`}
                        value={bill.vatAmount}
                      />
                    )}
                    {bill.serviceAmount > 0 && (
                      <Row
                        label={`Service ${bill.servicePercent}%`}
                        value={bill.serviceAmount}
                      />
                    )}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right: My Action + Who Paid / Unpaid List */}
          <div className="space-y-5 lg:col-span-5">
            {!isPayer && myDueForBill > 0.004 && (
              <section className="rounded-2xl border border-you-owe/25 bg-you-owe/8 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-label-sm text-on-surface-variant">
                      ยอดค้างจ่าย {payer?.name ?? "เพื่อน"}
                    </p>
                    <p className="money tabular-nums mt-0.5 text-headline-md font-bold text-you-owe">
                      {thb(myDueForBill, { decimals: myDueForBill % 1 !== 0 })}
                    </p>
                  </div>
                  <Button size="sm" onClick={goSettle} className="shrink-0">
                    จ่ายเลย
                  </Button>
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-headline-sm text-text-primary">
                  สถานะการจ่าย
                </h3>
                <span className="text-label-sm text-text-muted">
                  {participantRows.length} คน
                </span>
              </div>

              <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest">
                {participantRows.map((row) => {
                  const isMe = row.member.id === currentUserId;
                  return (
                    <div
                      key={row.member.id}
                      className="flex items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar member={row.member} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-title-md font-semibold text-text-primary">
                            {row.member.name}
                            {isMe && (
                              <span className="ml-1 text-label-sm font-medium text-primary">
                                (คุณ)
                              </span>
                            )}
                          </p>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {row.status === "payer" ? (
                              <span className="inline-flex items-center rounded-full bg-primary-fixed px-2 py-0.5 text-[11px] font-semibold text-primary">
                                ผู้สำรองจ่าย
                              </span>
                            ) : row.status === "paid" ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-owed-to-you/15 px-2 py-0.5 text-[11px] font-semibold text-owed-to-you">
                                <CheckCircle2
                                  className="h-3 w-3"
                                  strokeWidth={2.2}
                                />
                                จ่ายแล้ว
                              </span>
                            ) : row.status === "partial" ? (
                              <span className="money tabular-nums inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                ค้างอีก{" "}
                                {thb(row.remaining, {
                                  decimals: row.remaining % 1 !== 0,
                                })}
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-you-owe/12 px-2 py-0.5 text-[11px] font-semibold text-you-owe">
                                ยังไม่จ่าย
                              </span>
                            )}

                            {row.slipUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setViewingSlip({
                                    url: row.slipUrl!,
                                    memberName: row.member.name,
                                    amount: row.paidAmount || row.share,
                                  })
                                }
                                className="press ring-focus inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-container-low px-2 py-0.5 text-[11px] font-medium text-on-surface-variant transition-colors hover:border-primary/40 hover:text-primary"
                              >
                                <Icon name="image" size={12} />
                                ดูสลิป
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={cn(
                            "money tabular-nums text-title-md font-bold",
                            row.status === "paid"
                              ? "text-owed-to-you"
                              : row.status === "unpaid" ||
                                  row.status === "partial"
                                ? "text-you-owe"
                                : "text-text-primary",
                          )}
                        >
                          {thb(row.share, { decimals: row.share % 1 !== 0 })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="flex flex-wrap gap-2.5">
              {isPayer && (
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => router.push(`/bills/${bill.id}/edit`)}
                  icon={<Icon name="edit" size={18} />}
                  className="sm:flex-1"
                >
                  แก้ไขบิล
                </Button>
              )}
              {group && (
                <Button
                  variant={isPayer ? "ghost" : "secondary"}
                  fullWidth
                  onClick={() => router.push(`/groups/${group.id}/add-bill`)}
                  icon={<Icon name="add" size={18} />}
                  className={isPayer ? "sm:w-auto" : "sm:flex-1"}
                >
                  เพิ่มบิลใหม่ในกลุ่ม
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>

      {photoOpen && bill.imageUrl && (
        <Modal
          open
          onClose={() => setPhotoOpen(false)}
          centered
          size="lg"
          eyebrow="รูปเหตุการณ์"
          title={bill.title}
          footer={
            <Button fullWidth onClick={() => setPhotoOpen(false)}>
              ปิด
            </Button>
          }
        >
          <div className="grid place-items-center overflow-hidden rounded-xl bg-surface-container-low p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bill.imageUrl}
              alt={`รูปเหตุการณ์ ${bill.title}`}
              className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
        </Modal>
      )}

      <Modal
        open={Boolean(viewingSlip)}
        onClose={() => setViewingSlip(null)}
        centered
        size="md"
        title="สลิปการโอนเงิน"
        footer={
          <Button fullWidth onClick={() => setViewingSlip(null)}>
            ปิด
          </Button>
        }
      >
        {viewingSlip && (
          <div className="space-y-3.5">
            <div className="grid place-items-center overflow-hidden rounded-xl bg-surface-container-low p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={viewingSlip.url}
                alt={`สลิปการโอนเงินของ ${viewingSlip.memberName}`}
                className="max-h-[60vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-container-low/50 px-3.5 py-2.5">
              <span className="text-label-lg font-semibold text-text-primary">
                {viewingSlip.memberName}
              </span>
              <span className="money tabular-nums text-title-md font-bold text-owed-to-you">
                {thb(viewingSlip.amount, {
                  decimals: viewingSlip.amount % 1 !== 0,
                })}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-body-md">
      <span className="text-text-muted">{label}</span>
      <span className="money tabular-nums font-medium text-text-primary">
        {thb(value, { decimals: value % 1 !== 0 })}
      </span>
    </div>
  );
}
