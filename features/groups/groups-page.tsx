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

  return (
    <AppShell>
      <AppHeader variant="brand" active="groups" />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <section className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-label-md font-medium text-text-muted">
              ภาพรวมกลุ่ม
            </p>
            <h1 className="mt-0.5 truncate text-headline-lg text-text-primary">
              สวัสดี {currentUser.name}
            </h1>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:shrink-0 sm:items-center">
            <Button
              variant="secondary"
              onClick={() => setJoinOpen(true)}
              icon={<Icon name="qr_code_2" size={18} />}
            >
              <span className="truncate">เข้าร่วมด้วยโค้ด</span>
            </Button>
            <Button
              onClick={() => setCreateOpen(true)}
              icon={<Icon name="add" size={19} weight={500} />}
            >
              <span className="truncate">สร้างกลุ่มใหม่</span>
            </Button>
          </div>
        </section>

        {myGroups.length > 0 && (
          <section
            aria-label="สรุปยอดรวมทุกกลุ่ม"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            <Link
              href="/debts"
              className="card-hover flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-container-lowest p-4"
            >
              <span className="text-label-md text-text-muted">
                เพื่อนติดคุณ
              </span>
              <p className="money mt-2 text-headline-md font-bold text-owed-to-you md:text-headline-lg">
                +{thb(summary.owedToYou, { decimals: summary.owedToYou % 1 !== 0 })}
              </p>
            </Link>

            <Link
              href="/debts"
              className="card-hover flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-container-lowest p-4"
            >
              <span className="text-label-md text-text-muted">
                คุณติดเพื่อน
              </span>
              <p className="money mt-2 text-headline-md font-bold text-you-owe md:text-headline-lg">
                -{thb(summary.youOwe, { decimals: summary.youOwe % 1 !== 0 })}
              </p>
            </Link>

            <div className="col-span-2 flex items-center justify-between rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 sm:col-span-1 sm:flex-col sm:items-start sm:justify-between">
              <span className="text-label-md text-text-muted">
                กลุ่มที่ใช้งาน
              </span>
              <p className="money text-headline-md font-bold text-text-primary sm:mt-2 md:text-headline-lg">
                {myGroups.length}{" "}
                <span className="text-body-md font-medium text-text-muted">
                  กลุ่ม
                </span>
              </p>
            </div>
          </section>
        )}

        <section aria-labelledby="my-groups-heading" className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2
              id="my-groups-heading"
              className="text-headline-sm text-text-primary"
            >
              กลุ่มของฉัน
            </h2>
            <span className="text-label-md text-text-muted">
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
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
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
