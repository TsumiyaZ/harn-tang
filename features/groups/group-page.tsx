"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AvatarStack } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { InviteSheet } from "./invite-sheet";
import { groupNet, groupTotal } from "@/lib/finance";
import { cn, relativeDate, thb } from "@/lib/utils";

const iconTones = [
  "bg-primary-fixed text-primary",
  "bg-tertiary-fixed text-tertiary",
  "bg-secondary-container text-on-secondary-container",
  "bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
];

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

  const group = groupById(groupId);

  if (loading) {
    return <PageSkeleton label="กำลังเปิดกลุ่ม..." />;
  }

  if (!group) {
    return (
      <div className="grid min-h-dvh place-items-center bg-surface px-4">
        <div className="w-full max-w-sm rounded-3xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-fixed text-primary">
            <Icon name="group_off" size={28} />
          </span>
          <h1 className="mt-3 text-headline-sm text-text-primary">
            ไม่พบกลุ่มนี้
          </h1>
          <p className="mt-1 text-body-md text-on-surface-variant">
            กลุ่มอาจถูกลบ หรือลิงก์ไม่ถูกต้อง
          </p>
          <Button className="mt-4" onClick={() => router.push("/groups")}>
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
        backHref="/groups"
        actions={
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="press flex h-9 min-h-9 items-center gap-1.5 rounded-full bg-primary-fixed px-3 text-label-md font-semibold text-primary transition-all hover:bg-primary-fixed-dim"
          >
            <Icon name="qr_code_2" size={17} />
            <span className="hidden sm:inline">ชวนเพื่อนเข้ากลุ่ม</span>
            <span className="sm:hidden">ชวนเพื่อน</span>
          </button>
        }
      />

      <main className="mx-auto w-full max-w-5xl space-y-5 px-4 pb-8 pt-4">
        <section
          aria-label="สมาชิกในกลุ่ม"
          className="animate-fade-up flex items-center justify-between gap-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <AvatarStack members={groupMembers} max={5} size="md" />
            <div className="min-w-0">
              <p className="truncate text-body-md font-medium text-text-primary">
                {groupMembers.map((member) => member.name).join(", ")}
              </p>
              <p className="text-label-sm text-on-surface-variant">
                สมาชิก {groupMembers.length} คน · ทุกคนมีสิทธิ์เท่ากัน
              </p>
            </div>
          </div>
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-1 text-label-sm text-on-surface-variant sm:flex">
            <Icon name="lock" size={14} />
            เลือกได้เฉพาะคนในกลุ่ม
          </span>
        </section>

        <section aria-label="สรุปยอดหนี้ของคุณในกลุ่ม">
          <div className="animate-fade-up rounded-2xl border border-border-subtle bg-surface-container-low p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-container-lowest text-primary">
                  <Icon name="account_balance_wallet" size={20} />
                </span>
                <div className="min-w-0">
                  <p className="text-label-md text-on-surface-variant">
                    สถานะของคุณในกลุ่มนี้
                  </p>
                  <p
                    className={cn(
                      "money text-headline-sm font-bold",
                      net > 0.004
                        ? "text-owed-to-you"
                        : net < -0.004
                          ? "text-you-owe"
                          : "text-text-primary",
                    )}
                  >
                    {net > 0.004
                      ? `เพื่อนติดคุณ ${thb(net)}`
                      : net < -0.004
                        ? `คุณต้องจ่ายเพิ่ม ${thb(Math.abs(net))}`
                        : "เคลียร์ครบแล้ว 🎉"}
                  </p>
                  <p className="money mt-0.5 text-label-sm text-text-muted">
                    ยอดรวมในกลุ่ม {thb(total)}
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={goSettle}
                className="shrink-0"
              >
                {net < -0.004 ? "เคลียร์ยอด" : "ดูยอดหนี้"}
              </Button>
            </div>
          </div>
        </section>

        <section aria-label="รายการบิลและหนี้ในกลุ่ม" className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-title-md font-semibold text-text-primary">
              รายการล่าสุด
            </h2>
            <span className="text-label-md text-on-surface-variant">
              {groupBills.length} รายการ
            </span>
          </div>

          {groupBills.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-border-subtle bg-surface-container-lowest px-6 py-12 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary-fixed text-primary">
                <Icon name="receipt_long" size={28} />
              </span>
              <h3 className="mt-3 text-title-md font-semibold text-text-primary">
                ยังไม่มีบิลในกลุ่มนี้
              </h3>
              <p className="mt-1 text-body-md text-on-surface-variant">
                เริ่มจากกรอกยอดหรือเพิ่มรายการ แล้วหารกับเพื่อนในกลุ่ม
              </p>
              <Link
                href={`/groups/${group.id}/add-bill`}
                className="press mt-4 inline-flex h-11 items-center gap-1.5 rounded-xl bg-brand-gradient px-4 text-label-lg font-semibold text-on-primary shadow-soft"
              >
                <Icon name="add_a_photo" size={19} />
                เพิ่มบิลแรก
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {groupBills.map((bill, index) => {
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
                    className="card-hover animate-fade-up flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-card p-4"
                    style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={cn(
                          "grid h-11 w-11 shrink-0 place-items-center rounded-xl",
                          iconTones[index % iconTones.length],
                        )}
                      >
                        <Icon name={bill.icon} size={22} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-title-md font-semibold text-text-primary">
                          {bill.title}
                        </h3>
                        <p className="truncate text-body-md text-on-surface-variant">
                          {payerName} สำรองจ่าย · {relativeDate(bill.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="money text-title-md font-semibold text-text-primary">
                        {thb(bill.total)}
                      </p>
                      <p
                        className={cn(
                          "money mt-0.5 text-label-md font-semibold",
                          isPayer
                            ? "text-owed-to-you"
                            : myShare > 0.004
                              ? "text-you-owe"
                              : "text-text-muted",
                        )}
                      >
                        {isPayer
                          ? bill.total - myShare > 0.004
                            ? `เพื่อนติดคุณ ${thb(bill.total - myShare)}`
                            : "จ่ายเองทั้งหมด"
                          : myShare > 0.004
                            ? `ส่วนของคุณ ${thb(myShare)}`
                            : "ไม่ได้ร่วมบิลนี้"}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <aside className="flex items-start gap-2.5 rounded-xl bg-surface-container-lowest px-3.5 py-3 text-label-md text-on-surface-variant">
          <Icon name="info" size={17} className="mt-0.5 shrink-0 text-primary" />
          <p>
            บิลทุกใบในกลุ่มนี้เลือกผู้ร่วมหารได้เฉพาะสมาชิก {groupMembers.length} คน
            และทุกคนสามารถเพิ่มบิลได้เท่ากัน
          </p>
        </aside>
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] z-40 px-4 md:bottom-6">
        <div className="pointer-events-auto mx-auto flex max-w-5xl justify-end">
          <Link
            href={`/groups/${group.id}/add-bill`}
            className="press flex h-12 items-center gap-2 rounded-xl bg-brand-gradient px-4 text-label-lg font-semibold text-on-primary shadow-hero transition-all hover:brightness-[1.03] sm:px-5"
          >
            <Icon name="add_card" size={20} />
            <span>เพิ่มบิล / ค่าใช้จ่าย</span>
          </Link>
        </div>
      </div>

      <InviteSheet
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        group={group}
        members={groupMembers}
      />
    </AppShell>
  );
}

function GroupJoinGate({
  group,
  memberCount,
  onJoin,
}: {
  group: { id: string; name: string; emoji: string; location?: string; inviteCode: string };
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
      <div className="w-full max-w-sm overflow-hidden rounded-[26px] border border-border-subtle bg-surface-container-lowest shadow-[0_24px_70px_rgba(15,23,42,0.1)]">
        <div className="bg-hero px-5 py-7 text-center text-on-primary">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/20 text-4xl backdrop-blur-sm">
            {group.emoji}
          </span>
          <p className="mt-3 text-label-md font-semibold uppercase tracking-[0.16em] text-on-primary/80">
            คำเชิญเข้าร่วมกลุ่ม
          </p>
          <h1 className="mt-1 text-headline-md font-bold">{group.name}</h1>
          <p className="mt-1 text-body-md text-on-primary/85">
            {group.location ?? "หารค่าใช้จ่ายกับเพื่อนได้ง่ายขึ้น"}
          </p>
        </div>
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between rounded-xl bg-surface-card px-3.5 py-3 text-label-md">
            <span className="text-on-surface-variant">สมาชิกในกลุ่ม</span>
            <span className="font-semibold text-text-primary">
              {memberCount} คน
            </span>
          </div>
          <p className="text-body-md leading-relaxed text-on-surface-variant">
            คุณยังไม่ได้เป็นสมาชิกกลุ่มนี้ เข้าร่วมเพื่อดูบิลและเริ่มหารค่าใช้จ่ายกับเพื่อน
          </p>
          <Button
            size="lg"
            fullWidth
            loading={joining}
            onClick={join}
            icon={<Icon name="group_add" size={19} />}
          >
            เข้าร่วมกลุ่มนี้
          </Button>
          <button
            type="button"
            onClick={() => router.push(`/join/${group.inviteCode}`)}
            className="w-full rounded-lg py-1 text-center text-label-md font-semibold text-primary hover:underline"
          >
            ดูรายละเอียดคำเชิญ
          </button>
        </div>
      </div>
    </main>
  );
}
