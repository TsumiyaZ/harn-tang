"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { GroupCard } from "./group-card";
import { CreateGroupDialog } from "./create-group-dialog";
import { JoinGroupDialog } from "./join-group-dialog";
import { debtSummary, groupNet, groupTotal, pairBalances } from "@/lib/finance";
import { thb } from "@/lib/utils";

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

  const myGroups = useMemo(
    () => groups.filter((group) => group.memberIds.includes(currentUserId)),
    [groups, currentUserId],
  );

  const summary = useMemo(
    () => debtSummary(pairBalances(ledger, currentUserId)),
    [ledger, currentUserId],
  );

  const hasBalance = summary.owedToYou > 0.004 || summary.youOwe > 0.004;

  return (
    <AppShell>
      <AppHeader variant="brand" active="groups" />

      <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 md:space-y-6 md:px-8 md:py-8">
        <section className="animate-fade-up flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="truncate text-headline-lg text-text-primary">
            สวัสดี {currentUser.name}
          </h1>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:shrink-0 sm:items-center">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setJoinOpen(true)}
              icon={<Icon name="qr_code_2" size={17} />}
            >
              <span className="truncate">เข้าร่วมด้วยโค้ด</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setCreateOpen(true)}
              icon={<Icon name="add" size={18} weight={500} />}
            >
              <span className="truncate">สร้างกลุ่มใหม่</span>
            </Button>
          </div>
        </section>

        {hasBalance && (
          <Link
            href="/debts"
            className="card-hover flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-container-lowest px-4 py-3"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label-md">
              {summary.owedToYou > 0.004 && (
                <span className="money font-semibold text-owed-to-you">
                  เพื่อนติดคุณ +
                  {thb(summary.owedToYou, {
                    decimals: summary.owedToYou % 1 !== 0,
                  })}
                </span>
              )}
              {summary.youOwe > 0.004 && (
                <span className="money font-semibold text-you-owe">
                  คุณติดเพื่อน -
                  {thb(summary.youOwe, { decimals: summary.youOwe % 1 !== 0 })}
                </span>
              )}
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-label-sm font-semibold text-primary">
              เคลียร์ยอด
              <Icon name="chevron_right" size={16} />
            </span>
          </Link>
        )}

        <section aria-labelledby="my-groups-heading" className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2
              id="my-groups-heading"
              className="text-title-md font-semibold text-text-primary"
            >
              กลุ่มของฉัน
            </h2>
            <span className="text-label-sm text-text-muted">
              {myGroups.length} กลุ่ม
            </span>
          </div>

          {myGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-container-lowest px-6 py-14 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary-fixed text-primary">
                <Icon name="group_add" size={24} />
              </span>
              <h3 className="mt-3.5 text-title-md font-semibold text-text-primary">
                ยังไม่มีกลุ่มหารตังค์
              </h3>
              <p className="mt-1 max-w-xs text-body-md text-text-muted">
                สร้างกลุ่มแรกแล้วส่งลิงก์ให้เพื่อน หรือเข้าร่วมด้วยรหัสกลุ่มที่มีอยู่
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  onClick={() => setCreateOpen(true)}
                  icon={<Icon name="add" size={18} />}
                >
                  สร้างกลุ่มแรก
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setJoinOpen(true)}
                  icon={<Icon name="qr_code_2" size={18} />}
                >
                  เข้าร่วมด้วยโค้ด
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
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
      </main>

      <CreateGroupDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />
      <JoinGroupDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
    </AppShell>
  );
}
