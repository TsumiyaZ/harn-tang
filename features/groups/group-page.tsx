"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Icon } from "@/components/ui/icon";
import { Button, IconButton } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { GroupSettingsDialog } from "./group-settings-dialog";
import { InviteSheet } from "./invite-sheet";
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
    members,
    loading,
    setActiveGroupId,
    joinGroup,
  } = useApp();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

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
  const otherMembers = groupMembers.filter(
    (member) => member.id !== currentUserId,
  );
  const selfMember = groupMembers.find((member) => member.id === currentUserId);
  const stackMembers = selfMember
    ? [...otherMembers, selfMember]
    : otherMembers;
  const modalMembers = selfMember
    ? [selfMember, ...otherMembers]
    : otherMembers;
  const groupBills = billsForGroup(group.id);

  return (
    <AppShell>
      <AppHeader
        variant="back"
        title={group.name}
        subtitle={`สมาชิก ${groupMembers.length} คน`}
        backHref="/groups"
        showBackButton="desktop"
        actions={
          <IconButton
            icon="settings"
            label="ตั้งค่ากลุ่ม"
            onClick={() => setSettingsOpen(true)}
          />
        }
      />

      <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 md:px-8 md:pb-24 md:pt-6">
        <section aria-label="รายการบิลในกลุ่ม" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-baseline gap-2">
              <h2 className="text-headline-sm text-text-primary">
                รายการบิล
              </h2>
              <span className="text-label-sm text-text-muted">
                {groupBills.length} รายการ
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMembersOpen(true)}
                aria-label={`ดูรายชื่อสมาชิกทั้งหมด (${groupMembers.length} คน)`}
                title={`สมาชิกในกลุ่ม ${groupMembers.length} คน`}
                className="group press ring-focus inline-flex h-11 items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-2 transition-colors hover:border-outline-variant hover:bg-surface-container-low/70 md:h-10"
              >
                <AvatarStack members={stackMembers} max={3} size="sm" />
                {groupMembers.length <= 3 && (
                  <span className="money tabular-nums pr-0.5 text-label-sm font-semibold text-on-surface-variant transition-colors group-hover:text-text-primary">
                    {groupMembers.length}
                  </span>
                )}
              </button>

              <IconButton
                icon="person_add"
                label="ชวนเพื่อน"
                variant="secondary"
                size={18}
                onClick={() => setInviteOpen(true)}
              />
            </div>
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
                className="press ring-focus mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0d9488] px-4 text-label-lg font-semibold text-white shadow-soft transition-colors hover:bg-[#0f766e] dark:bg-[#14b8a6] dark:text-slate-950 dark:hover:bg-[#2dd4bf]"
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
                    className="group flex items-center justify-between gap-3 p-4 transition-colors hover:bg-surface-container-low/50 md:px-5"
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
                        className="hidden text-outline transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary sm:block"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <Link
        href={`/groups/${group.id}/add-bill`}
        aria-label="เพิ่มบิล"
        title="เพิ่มบิล"
        className="press ring-focus group fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-[#0d9488] text-white shadow-float transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0f766e] hover:shadow-hero md:bottom-7 md:right-8 dark:bg-[#14b8a6] dark:text-slate-950 dark:hover:bg-[#2dd4bf]"
      >
        <Icon
          name="add"
          size={28}
          weight={500}
          className="transition-transform duration-200 group-hover:rotate-90"
        />
      </Link>

      <Modal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        title={`สมาชิกในกลุ่ม (${groupMembers.length})`}
        size="sm"
        footer={
          <Button
            variant="soft"
            fullWidth
            icon={<Icon name="person_add" size={18} />}
            onClick={() => {
              setMembersOpen(false);
              setInviteOpen(true);
            }}
          >
            ชวนเพื่อนเข้ากลุ่ม
          </Button>
        }
      >
        <ul className="divide-y divide-border-subtle/80">
          {modalMembers.map((member) => {
            const isSelf = member.id === currentUserId;
            return (
              <li
                key={member.id}
                className="flex items-center gap-3 py-3 first:pt-0.5 last:pb-0.5"
              >
                <Avatar member={member} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-title-md font-semibold text-text-primary">
                      {member.name}
                    </p>
                    {isSelf && (
                      <span className="shrink-0 rounded-full bg-primary-fixed px-2 py-0.5 text-[11px] font-semibold text-primary">
                        คุณ
                      </span>
                    )}
                  </div>
                  {member.email && (
                    <p className="mt-0.5 truncate text-label-sm text-text-muted">
                      {member.email}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Modal>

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
