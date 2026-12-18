"use client";

import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { billDebts } from "@/lib/finance";
import type { Bill } from "@/lib/types";
import { cn, formatDateTime, thb } from "@/lib/utils";

const splitModeLabel = {
  equal: "หารเท่ากัน",
  exact: "ระบุยอดแต่ละคน",
  itemized: "หารตามรายการ",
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

  const group = groupById(bill.groupId);
  const payer = memberById(bill.paidById);
  const myShare = bill.shares[currentUserId] ?? 0;
  const isPayer = bill.paidById === currentUserId;

  const participants = useMemo(() => {
    const ids = Object.keys(bill.shares).filter(
      (id) => (bill.shares[id] ?? 0) > 0.004,
    );
    return ids
      .map((id) => memberById(id))
      .filter((member): member is NonNullable<typeof member> => Boolean(member))
      .sort((a, b) => {
        if (a.id === bill.paidById) return -1;
        if (b.id === bill.paidById) return 1;
        return a.name.localeCompare(b.name, "th");
      });
  }, [bill.shares, bill.paidById, memberById]);

  const myDueForBill = useMemo(() => {
    if (isPayer) return 0;
    const debt = billDebts(ledger, currentUserId).find(
      (row) => row.billId === bill.id && row.amount < 0,
    );
    return debt ? Math.abs(debt.amount) : 0;
  }, [isPayer, ledger, currentUserId, bill.id]);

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
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left: Receipt Card */}
          <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest lg:col-span-7">
            {bill.imageUrl && (
              <div className="flex justify-center border-b border-border-subtle bg-surface-container-low/55 px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => setPhotoOpen(true)}
                  aria-label="ขยายรูปเหตุการณ์"
                  className="press ring-focus group relative inline-flex max-w-full items-center justify-center overflow-hidden rounded-xl"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bill.imageUrl}
                    alt={`รูปเหตุการณ์ ${bill.title}`}
                    className="max-h-52 w-auto max-w-full rounded-xl object-contain transition-opacity duration-200 group-hover:opacity-95 sm:max-h-60"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/60 text-white opacity-85 backdrop-blur-sm transition-opacity group-hover:opacity-100"
                  >
                    <Icon name="zoom_in" size={16} />
                  </span>
                </button>
              </div>
            )}

            <div className="border-b border-border-subtle p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant">
                    <Icon name={bill.icon} size={22} />
                  </span>
                  <div className="min-w-0">
                    <h1 className="truncate text-headline-md font-bold text-text-primary">
                      {bill.title}
                    </h1>
                    <p className="mt-0.5 text-label-md text-text-muted">
                      {formatDateTime(bill.createdAt)}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-label-sm font-semibold",
                    bill.source === "ai"
                      ? "bg-primary-fixed text-primary"
                      : "bg-surface-container-low text-text-muted",
                  )}
                >
                  {bill.source === "ai" ? "AI สแกน" : "กรอกเอง"}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span className="block text-label-sm text-text-muted">
                    ยอดรวมทั้งหมด
                  </span>
                  <p className="money mt-0.5 text-display-lg-mobile font-bold text-text-primary md:text-display-lg">
                    {thb(bill.total, { decimals: bill.total % 1 !== 0 })}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-on-surface-variant">
                  {payer && <Avatar member={payer} size="xs" />}
                  <span className="text-label-sm font-semibold">
                    {payer?.name ?? "เพื่อน"} สำรองจ่าย
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-label-lg font-semibold text-text-primary">
                  {bill.items.length > 0
                    ? `รายการในบิล (${bill.items.length})`
                    : `วิธีหาร · ${splitModeLabel[bill.splitMode]}`}
                </h2>
                {bill.items.length > 0 && (
                  <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 text-label-sm text-text-muted">
                    {splitModeLabel[bill.splitMode]}
                  </span>
                )}
              </div>

              {bill.items.length === 0 ? (
                <div className="rounded-xl bg-surface-container-low px-4 py-3.5">
                  <p className="text-body-md text-on-surface-variant">
                    บิลนี้หารเท่ากัน {participants.length} คน
                    {bill.total > 0 && participants.length > 0
                      ? ` · คนละ ${thb(bill.total / participants.length, {
                          decimals: (bill.total / participants.length) % 1 !== 0,
                        })}`
                      : ""}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border-subtle">
                  {bill.items.map((item) => {
                    const amount = item.quantity * item.unitPrice;
                    const itemMembers = members.filter((member) =>
                      item.participantIds.includes(member.id),
                    );
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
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
                          <div className="mt-1.5 flex items-center gap-2">
                            <AvatarStack members={itemMembers} max={4} size="xs" />
                            <span className="text-label-sm text-text-muted">
                              {itemMembers.length > 0
                                ? `หาร ${itemMembers.length} คน`
                                : "ยังไม่ได้เลือกคนหาร"}
                            </span>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="money text-title-md font-semibold text-text-primary">
                            {thb(amount, { decimals: amount % 1 !== 0 })}
                          </p>
                          <p className="money text-label-sm text-text-muted">
                            {itemMembers.length > 0
                              ? `${thb(amount / itemMembers.length, {
                                  decimals:
                                    (amount / itemMembers.length) % 1 !== 0,
                                })} / คน`
                              : "—"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {(bill.vatAmount > 0 || bill.serviceAmount > 0) && (
                <div className="space-y-1.5 border-t border-dashed border-border-subtle pt-4">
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

              {bill.note && (
                <div className="flex items-start gap-2 rounded-xl bg-surface-container-low px-3.5 py-3">
                  <Icon
                    name="sticky_note_2"
                    size={17}
                    className="mt-0.5 shrink-0 text-text-muted"
                  />
                  <p className="text-body-md leading-relaxed text-on-surface-variant">
                    {bill.note}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Right: Personal Balance + Per-Person Breakdown */}
          <div className="space-y-5 lg:col-span-5">
            {!isPayer && myShare > 0.004 && (
              <section
                className={cn(
                  "rounded-2xl border p-4",
                  myDueForBill > 0.004
                    ? "border-you-owe/25 bg-you-owe/8"
                    : "border-owed-to-you/25 bg-owed-to-you/8",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-label-sm text-on-surface-variant">
                      {myDueForBill > 0.004
                        ? `ยอดค้างจ่าย ${payer?.name ?? "เพื่อน"} (บิลนี้)`
                        : "บิลนี้เคลียร์แล้ว"}
                    </p>
                    <p
                      className={cn(
                        "money tabular-nums mt-0.5 text-headline-md font-bold",
                        myDueForBill > 0.004
                          ? "text-you-owe"
                          : "text-owed-to-you",
                      )}
                    >
                      {myDueForBill > 0.004
                        ? thb(myDueForBill, { decimals: myDueForBill % 1 !== 0 })
                        : `ส่วนของคุณ ${thb(myShare, { decimals: myShare % 1 !== 0 })}`}
                    </p>
                    {myDueForBill > 0.004 && myShare - myDueForBill > 0.004 && (
                      <p className="money tabular-nums mt-0.5 text-label-sm text-text-muted">
                        คงเหลือจากส่วนของคุณ{" "}
                        {thb(myShare, { decimals: myShare % 1 !== 0 })}
                      </p>
                    )}
                  </div>
                  {myDueForBill > 0.004 && (
                    <Button size="sm" onClick={goSettle} className="shrink-0">
                      เคลียร์ยอด
                    </Button>
                  )}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-headline-sm text-text-primary">
                  ส่วนแบ่งแต่ละคน
                </h2>
                <span className="text-label-md text-text-muted">
                  {participants.length} คน
                </span>
              </div>

              <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest">
                {participants.map((member) => {
                  const share = bill.shares[member.id] ?? 0;
                  const isBillPayer = member.id === bill.paidById;
                  const isMe = member.id === currentUserId;
                  const recovered = Math.max(0, bill.total - share);
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 p-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar member={member} size="md" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-title-md font-semibold text-text-primary">
                              {member.name}
                              {isMe && (
                                <span className="ml-1 text-label-sm font-medium text-primary">
                                  (คุณ)
                                </span>
                              )}
                            </p>
                            {isBillPayer && (
                              <span className="rounded-full bg-primary-fixed px-2 py-0.5 text-[11px] font-semibold text-primary">
                                ผู้จ่าย
                              </span>
                            )}
                          </div>
                          <p
                            className={cn(
                              "mt-0.5 text-label-sm",
                              isBillPayer
                                ? recovered > 0.004
                                  ? "text-owed-to-you"
                                  : "text-text-muted"
                                : isMe
                                  ? "text-you-owe"
                                  : "text-text-muted",
                            )}
                          >
                            {isBillPayer
                              ? recovered > 0.004
                                ? `ได้รับคืนสุทธิ ${thb(recovered, { decimals: recovered % 1 !== 0 })}`
                                : "จ่ายเองทั้งหมด"
                              : isMe
                                ? `ค้างจ่าย ${payer?.name ?? "ผู้จ่าย"}`
                                : `ค้างจ่าย ${payer?.name ?? "ผู้จ่าย"}`}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={cn(
                            "money text-title-md font-semibold",
                            !isBillPayer && isMe
                              ? "text-you-owe"
                              : "text-text-primary",
                          )}
                        >
                          {thb(share, { decimals: share % 1 !== 0 })}
                        </p>
                        <p className="text-label-sm text-text-muted">ส่วนแบ่ง</p>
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
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-body-md">
      <span className="text-text-muted">{label}</span>
      <span className="money font-medium text-text-primary">
        {thb(value, { decimals: value % 1 !== 0 })}
      </span>
    </div>
  );
}
