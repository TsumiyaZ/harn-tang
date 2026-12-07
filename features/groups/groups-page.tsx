"use client";

import { useState } from "react";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Icon } from "@/components/ui/icon";
import { GroupCard } from "./group-card";
import { CreateGroupDialog } from "./create-group-dialog";
import { JoinGroupDialog } from "./join-group-dialog";
import { groupNet, groupTotal } from "@/lib/finance";
import { cn } from "@/lib/utils";

export function GroupsPage() {
  const {
    groups,
    members,
    bills,
    ledger,
    currentUser,
    currentUserId,
    setActiveGroupId,
  } = useApp();

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const myGroups = groups.filter((group) =>
    group.memberIds.includes(currentUserId),
  );

  return (
    <AppShell>
      <AppHeader
        variant="brand"
        active="groups"
        showDesktopNav
        showNotifications
      />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-8 pt-5 md:pt-7">
        <section className="animate-fade-up flex items-end justify-between gap-4">
          <div>
            <p className="text-label-md font-semibold uppercase tracking-[0.14em] text-primary">
              ยินดีต้อนรับกลับ
            </p>
            <h1 className="mt-1 text-headline-md text-text-primary md:text-headline-lg">
              สวัสดี {currentUser.name} 👋
            </h1>
            <p className="mt-0.5 text-body-md text-on-surface-variant">
              พร้อมหารบิลกับเพื่อนหรือยัง?
            </p>
          </div>
          <div className="hidden items-center gap-2 rounded-2xl border border-border-subtle bg-surface-container-lowest px-3 py-2 sm:flex">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-owed-to-you/10 text-owed-to-you">
              <Icon name="savings" size={19} filled />
            </span>
            <div>
              <p className="text-label-sm text-text-muted">กลุ่มที่ใช้งาน</p>
              <p className="money text-label-lg font-bold text-text-primary">
                {myGroups.length} กลุ่ม
              </p>
            </div>
          </div>
        </section>

        <section aria-label="การดำเนินการด่วน" className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="press flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-brand-gradient px-3 text-label-lg font-semibold text-on-primary shadow-[0_6px_16px_rgba(37,99,235,0.24)] transition-all hover:brightness-[1.03]"
          >
            <Icon name="add" size={20} weight={500} />
            <span className="truncate">สร้างกลุ่มใหม่</span>
          </button>
          <button
            type="button"
            onClick={() => setJoinOpen(true)}
            className="press flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-surface-container-low px-3 text-label-lg font-semibold text-primary transition-all hover:bg-primary-fixed/50"
          >
            <Icon name="qr_code_2" size={20} />
            <span className="truncate">เข้าร่วมด้วยโค้ด/ลิงก์</span>
          </button>
        </section>

        <section aria-labelledby="my-groups-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2
              id="my-groups-heading"
              className="text-headline-sm text-text-primary"
            >
              กลุ่มของฉัน
            </h2>
            <span className="text-label-md text-on-surface-variant">
              {myGroups.length} กลุ่ม
            </span>
          </div>

          {myGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-container-lowest px-6 py-14 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary-fixed text-primary">
                <Icon name="group_add" size={28} />
              </span>
              <h3 className="mt-3 text-title-md font-semibold text-text-primary">
                ยังไม่มีกลุ่ม
              </h3>
              <p className="mt-1 text-body-md text-on-surface-variant">
                สร้างกลุ่มแรกแล้วชวนเพื่อนมาหารบิลกันเลย
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
              {myGroups.map((group, index) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  index={index}
                  members={members.filter((member) =>
                    group.memberIds.includes(member.id),
                  )}
                  total={groupTotal(bills, group.id)}
                  net={groupNet(ledger, group.id, currentUserId)}
                  onOpen={() => setActiveGroupId(group.id)}
                />
              ))}
            </div>
          )}
        </section>

        <aside className="animate-fade-up flex items-start gap-3 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary">
            <Icon name="auto_awesome" size={20} filled />
          </span>
          <div>
            <p className="text-label-lg font-semibold text-text-primary">
              สแกนบิลด้วย AI
            </p>
            <p className="mt-0.5 text-body-md leading-relaxed text-on-surface-variant">
              ถ่ายรูปใบเสร็จให้ AI แยกรายการ แล้วแตะเลือกได้เลยว่าใครรับผิดชอบเมนูไหน
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {["แยกรายการ", "หารตามเมนู", "คำนวณ VAT/Service"].map((label) => (
                <span
                  key={label}
                  className={cn(
                    "rounded-full bg-surface-card px-2.5 py-1 text-label-sm text-on-surface-variant",
                  )}
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </aside>
      </main>

      <CreateGroupDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />
      <JoinGroupDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
    </AppShell>
  );
}
