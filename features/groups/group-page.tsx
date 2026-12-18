"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AvatarStack } from "@/components/ui/avatar";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Icon } from "@/components/ui/icon";
import { Button, IconButton } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { GroupSettingsDialog } from "./group-settings-dialog";
import { InviteSheet } from "./invite-sheet";
import { groupNet, groupTotal } from "@/lib/finance";
import { cn, relativeDate, thb } from "@/lib/utils";

export function GroupPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = use(params);
  const router = useRouter();
  const {
    groupById,
    currentUserId,
    memberById,
    billsForGroup,
    bills,
    ledger,
    members,
    loading,
    setDebtFilter,
    setActiveGroupId,
    joinGroup,
  } = useApp();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [groupPhotoOpen, setGroupPhotoOpen] = useState(false);

  const group = groupById(groupId);

  if (loading) {
    return <PageSkeleton label="กำลังเปิดกลุ่ม..." />;
  }

  if (!group) {
    return (
      <div className="grid min-h-dvh place-items-center bg-surface px-4">
        <div className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant">
            <Icon name="group_off" size={24} />
          </span>
          <h1 className="mt-3 text-headline-sm text-text-primary">
            ไม่พบกลุ่มนี้
          </h1>
          <p className="mt-1 text-body-md text-text-muted">
            กลุ่มอาจถูกลบ หรือลิงก์ไม่ถูกต้อง
          </p>
          <Button className="mt-5" fullWidth onClick={() => router.push("/groups")}>
            กลับไปหน้ากลุ่ม
          </Button>
        </div>
      </div>
    );
  }

  if (!group.memberIds.includes(currentUserId)) {
    return (
      <GroupJoinGate
        group={group}
        memberCount={group.memberIds.length}
        onJoin={async () => {
          const joinedId = await joinGroup(group.inviteCode);
          if (joinedId) {
            setActiveGroupId(joinedId);
          }
          return Boolean(joinedId);
        }}
      />
    );
  }

  const groupMembers = members.filter((member) =>
    group.memberIds.includes(member.id),
  );
  const net = groupNet(ledger, group.id, currentUserId);
  const total = groupTotal(bills, group.id);
  const groupBills = billsForGroup(group.id);
  const currentGroupId = group.id;

  function goSettle() {
    setDebtFilter(currentGroupId);
    router.push("/debts");
  }

  return (
    <AppShell>
      <AppHeader
        variant="back"
        title={group.name}
        subtitle={`สมาชิก ${groupMembers.length} คน`}
        backHref="/groups"
        actions={
          <IconButton
            icon="settings"
            label="ตั้งค่ากลุ่ม"
            onClick={() => setSettingsOpen(true)}
          />
        }
      />

      <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4 md:space-y-6 md:px-8 md:py-6">
        <section
          aria-label="สรุปยอดและสมาชิกกลุ่ม"
          className="animate-fade-up overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest"
        >
          {group.imageUrl ? (
            <button
              type="button"
              onClick={() => setGroupPhotoOpen(true)}
              aria-label="ดูรูปกลุ่มขนาดเต็ม"
              className="press ring-focus group relative block h-32 w-full overflow-hidden bg-surface-container-low text-left sm:h-40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={group.imageUrl}
                alt={`รูปกลุ่ม ${group.name}`}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/10"
              />
              <span
                aria-hidden="true"
                className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/55 text-white backdrop-blur-sm transition-opacity group-hover:bg-slate-950/75"
              >
                <Icon name="zoom_in" size={16} />
              </span>
              <div className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-6">
                {Math.abs(net) > 0.004 && (
                  <p
                    className={cn(
                      "money text-headline-md font-bold leading-tight sm:text-headline-lg",
                      net > 0.004 ? "text-emerald-300" : "text-rose-300",
                    )}
                  >
                    {net > 0.004
                      ? `เพื่อนติดคุณ ${thb(net)}`
                      : `คุณติดเพื่อน ${thb(Math.abs(net))}`}
                  </p>
                )}
                <p
                  className={cn(
                    "money text-white/90",
                    Math.abs(net) > 0.004
                      ? "mt-0.5 text-label-sm text-white/80"
                      : "text-title-md font-semibold text-white",
                  )}
                >
                  ยอดรวมทั้งกลุ่ม {thb(total)} · {groupBills.length} บิล
                </p>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-3.5 px-4 pt-4">
              <GroupAvatar emoji={group.emoji} name={group.name} size="xl" />
              <div className="min-w-0 flex-1">
                {Math.abs(net) > 0.004 ? (
                  <>
                    <p
                      className={cn(
                        "money text-headline-md font-bold leading-tight sm:text-headline-lg",
                        net > 0.004 ? "text-owed-to-you" : "text-you-owe",
                      )}
                    >
                      {net > 0.004
                        ? `เพื่อนติดคุณ ${thb(net)}`
                        : `คุณติดเพื่อน ${thb(Math.abs(net))}`}
                    </p>
                    <p className="money mt-0.5 text-label-sm text-text-muted">
                      ยอดรวมทั้งกลุ่ม {thb(total)} · {groupBills.length} บิล
                    </p>
                  </>
                ) : (
                  <>
                    <p className="money text-headline-md font-bold leading-tight text-text-primary sm:text-headline-lg">
                      ยอดรวม {thb(total)}
                    </p>
                    <p className="money mt-0.5 text-label-sm text-text-muted">
                      {groupBills.length} บิล
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="space-y-3 p-3.5 sm:px-4 sm:py-3.5">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={goSettle}
                icon={<Icon name="account_balance_wallet" size={17} />}
                className="min-h-10"
              >
                {net < -0.004 ? "เคลียร์ยอด" : "ดูยอดหนี้"}
              </Button>
              <Link
                href={`/groups/${group.id}/add-bill`}
                className="press ring-focus inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2563eb] px-3.5 text-label-md font-semibold text-white shadow-soft transition-colors hover:bg-[#1d4ed8] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb]"
              >
                <Icon name="add" size={18} weight={500} />
                <span>เพิ่มบิล</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/80 pt-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <AvatarStack members={groupMembers} max={5} size="xs" />
                <p className="truncate text-label-sm text-on-surface-variant">
                  {groupMembers.map((member) => member.name).join(", ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                className="press ring-focus inline-flex min-h-8 items-center gap-1 rounded-full border border-primary/20 bg-primary-fixed px-2.5 text-label-sm font-semibold text-primary transition-colors hover:bg-primary-fixed-dim/80"
              >
                <Icon name="person_add" size={15} />
                <span>ชวนเพื่อน</span>
                <span className="money opacity-80">· {group.inviteCode}</span>
              </button>
            </div>
          </div>
        </section>

        <section aria-label="รายการบิลในกลุ่ม" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-headline-sm text-text-primary">
              รายการบิลล่าสุด
            </h2>
            <span className="text-label-md text-text-muted">
              {groupBills.length} รายการ
            </span>
          </div>

          {groupBills.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-border-subtle bg-surface-container-lowest px-6 py-9 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary-fixed text-primary">
                <Icon name="receipt_long" size={24} />
              </span>
              <h3 className="mt-3.5 text-title-md font-semibold text-text-primary">
                ยังไม่มีบิลในกลุ่มนี้
              </h3>
              <Link
                href={`/groups/${group.id}/add-bill`}
                className="press ring-focus mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#2563eb] px-4 text-label-lg font-semibold text-white shadow-soft transition-colors hover:bg-[#1d4ed8] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb]"
              >
                <Icon name="photo_camera" size={18} />
                เพิ่มบิลแรก
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest">
              {groupBills.map((bill) => {
                const myShare = bill.shares[currentUserId] ?? 0;
                const isPayer = bill.paidById === currentUserId;
                const payerName = isPayer
                  ? "คุณ"
                  : (memberById(bill.paidById)?.name ?? "เพื่อน");
                return (
                  <Link
                    key={bill.id}
                    href={`/bills/${bill.id}`}
                    onClick={() => setActiveGroupId(group.id)}
                    className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-surface-container-low/50 md:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={cn(
                          "grid shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-container-low text-on-surface-variant",
                          bill.imageUrl
                            ? "h-16 w-16 border border-border-subtle sm:h-16 sm:w-20"
                            : "h-11 w-11",
                        )}
                      >
                        {bill.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={bill.imageUrl}
                            alt={`รูปเหตุการณ์ ${bill.title}`}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Icon name={bill.icon} size={20} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="truncate text-title-md font-semibold text-text-primary">
                            {bill.title}
                          </h3>
                          {bill.source === "ai" && (
                            <span className="shrink-0 rounded-full bg-primary-fixed px-2 py-0.5 text-[11px] font-semibold text-primary">
                              AI
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-label-md text-text-muted">
                          {payerName} สำรองจ่าย · {relativeDate(bill.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right">
                        <p className="money text-title-md font-semibold text-text-primary">
                          {thb(bill.total)}
                        </p>
                        <p
                          className={cn(
                            "money mt-0.5 text-label-sm font-medium",
                            isPayer
                              ? "text-owed-to-you"
                              : myShare > 0.004
                                ? "text-you-owe"
                                : "text-text-muted",
                          )}
                        >
                          {isPayer
                            ? bill.total - myShare > 0.004
                              ? `รับคืน ${thb(bill.total - myShare)}`
                              : "จ่ายเองทั้งหมด"
                            : myShare > 0.004
                              ? `ส่วนของคุณ ${thb(myShare)}`
                              : "ไม่ได้ร่วมบิล"}
                        </p>
                      </div>
                      <Icon
                        name="chevron_right"
                        size={18}
                        className="hidden text-outline sm:block"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <InviteSheet
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        group={group}
        members={groupMembers}
      />

      <GroupSettingsDialog
        key={`${group.id}:${group.name}:${group.emoji}:${group.imageUrl ?? ""}`}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        group={group}
      />

      {groupPhotoOpen && group.imageUrl && (
        <Modal
          open
          onClose={() => setGroupPhotoOpen(false)}
          centered
          size="md"
          eyebrow="รูปกลุ่ม"
          title={group.name}
          footer={
            <Button fullWidth onClick={() => setGroupPhotoOpen(false)}>
              ปิด
            </Button>
          }
        >
          <div className="grid place-items-center overflow-hidden rounded-xl bg-surface-container-low p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={group.imageUrl}
              alt={`รูปกลุ่ม ${group.name}`}
              className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
        </Modal>
      )}
    </AppShell>
  );
}

function GroupJoinGate({
  group,
  memberCount,
  onJoin,
}: {
  group: {
    id: string;
    name: string;
    emoji: string;
    imageUrl?: string;
    location?: string;
    inviteCode: string;
  };
  memberCount: number;
  onJoin: () => Promise<boolean>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [joining, setJoining] = useState(false);

  async function join() {
    if (joining) return;
    setJoining(true);
    try {
      const joined = await onJoin();
      if (joined) {
        toast(`เข้าร่วมกลุ่ม "${group.name}" แล้ว`, "success");
      } else {
        toast("เข้าร่วมกลุ่มไม่สำเร็จ กรุณาลองใหม่", "error");
      }
    } catch {
      toast("เข้าร่วมกลุ่มไม่สำเร็จ กรุณาลองใหม่", "error");
    } finally {
      setJoining(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
        <GroupAvatar
          emoji={group.emoji}
          imageUrl={group.imageUrl}
          name={group.name}
          size="xl"
          className="mx-auto"
        />
        <p className="mt-4 text-label-sm font-semibold text-primary">
          คำเชิญเข้าร่วมกลุ่ม
        </p>
        <h1 className="mt-1 text-headline-md font-bold text-text-primary">
          {group.name}
        </h1>
        <p className="mt-1 text-body-md text-text-muted">
          {group.location ?? `สมาชิก ${memberCount} คน`}
        </p>

        <div className="mt-6 space-y-2.5">
          <Button
            size="lg"
            fullWidth
            loading={joining}
            onClick={join}
            icon={<Icon name="group_add" size={19} />}
          >
            เข้าร่วมกลุ่มนี้
          </Button>
          <Button
            variant="ghost"
            fullWidth
            onClick={() => router.push(`/join/${group.inviteCode}`)}
          >
            ดูรายละเอียดคำเชิญ
          </Button>
        </div>
      </div>
    </main>
  );
}
