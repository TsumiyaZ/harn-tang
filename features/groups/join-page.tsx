"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Brand } from "@/components/layout/brand";
import { AvatarStack } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useToast } from "@/components/ui/toast";
import { groupTotal } from "@/lib/finance";
import { thb } from "@/lib/utils";

export function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const router = useRouter();
  const toast = useToast();
  const {
    groups,
    members,
    bills,
    currentUserId,
    joinGroup,
    setActiveGroupId,
  } = useApp();
  const [joining, setJoining] = useState(false);

  const normalized = decodeURIComponent(code).trim().toUpperCase();
  const group = groups.find(
    (item) => item.inviteCode.toUpperCase() === normalized,
  );
  const alreadyMember = group?.memberIds.includes(currentUserId) ?? false;
  const groupMembers = group
    ? members.filter((member) => group.memberIds.includes(member.id))
    : [];

  async function join() {
    if (!group) return;
    setJoining(true);
    await new Promise((resolve) => setTimeout(resolve, 650));
    const groupId = joinGroup(normalized);
    setJoining(false);
    if (!groupId) {
      toast("เข้าร่วมกลุ่มไม่สำเร็จ ลองเปิดลิงก์ใหม่อีกครั้ง", "error");
      return;
    }
    setActiveGroupId(groupId);
    toast(`เข้าร่วมกลุ่ม "${group.name}" แล้ว`, "success");
    router.push(`/groups/${groupId}`);
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-surface px-4 py-10">
      <ThemeToggle className="absolute right-4 top-4 z-20 bg-surface-container-lowest/80 shadow-soft backdrop-blur-md" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary-fixed/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-tertiary-fixed/40 blur-3xl"
      />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Brand href="/groups" />
        </div>

        {group ? (
          <div className="animate-fade-up overflow-hidden rounded-[26px] border border-border-subtle bg-surface-container-lowest shadow-[0_24px_70px_rgba(15,23,42,0.1)]">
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

            <div className="space-y-5 p-5">
              <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface-card p-3.5">
                <div className="flex items-center gap-3">
                  <AvatarStack members={groupMembers} max={4} size="md" />
                  <div>
                    <p className="text-label-lg font-semibold text-text-primary">
                      {groupMembers.length} คนในกลุ่ม
                    </p>
                    <p className="money text-label-md text-on-surface-variant">
                      ยอดรวม {thb(groupTotal(bills, group.id))}
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-primary-fixed px-2.5 py-1 text-label-sm font-semibold text-primary">
                  {group.inviteCode}
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="text-label-md font-semibold text-on-surface-variant">
                  สมาชิกในกลุ่ม
                </p>
                <p className="text-body-md leading-relaxed text-text-primary">
                  {groupMembers.map((member) => member.name).join(", ")}
                </p>
              </div>

              {alreadyMember ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-xl bg-owed-to-you/10 px-3.5 py-2.5 text-label-md text-owed-to-you">
                    <Icon name="check_circle" size={17} filled />
                    คุณเป็นสมาชิกกลุ่มนี้อยู่แล้ว
                  </div>
                  <Button
                    size="lg"
                    fullWidth
                    onClick={() => router.push(`/groups/${group.id}`)}
                    iconRight={<Icon name="arrow_forward" size={19} />}
                  >
                    เปิดกลุ่ม
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <Button
                    size="lg"
                    fullWidth
                    loading={joining}
                    onClick={join}
                    icon={<Icon name="group_add" size={19} />}
                  >
                    เข้าร่วมกลุ่มนี้
                  </Button>
                  <p className="text-center text-label-md text-text-muted">
                    การเข้าร่วมจะใช้บัญชี {`"ต้น (Ton)"`} ในเดโมนี้
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="animate-fade-up rounded-[26px] border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-[0_24px_70px_rgba(15,23,42,0.1)]">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-error-container text-error">
              <Icon name="link_off" size={30} />
            </span>
            <h1 className="mt-4 text-headline-sm text-text-primary">
              ลิงก์เชิญไม่ถูกต้อง
            </h1>
            <p className="mt-1 text-body-md leading-relaxed text-on-surface-variant">
              รหัส <span className="font-semibold text-text-primary">{normalized || "—"}</span>{" "}
              ไม่พบในระบบ ตรวจสอบลิงก์จากเพื่อนอีกครั้ง
              หรือเข้าร่วมด้วยรหัสกลุ่มจากหน้าแรก
            </p>
            <Button
              className="mt-5"
              fullWidth
              onClick={() => router.push("/groups")}
              icon={<Icon name="group" size={18} />}
            >
              ไปหน้ากลุ่มของฉัน
            </Button>
          </div>
        )}

        <p className="mt-5 text-center text-label-md text-text-muted">
          ยังไม่มีบัญชี?{" "}
          <Link href="/" className="font-semibold text-primary hover:underline">
            เข้าสู่ระบบ / สมัครสมาชิก
          </Link>
        </p>
      </div>
    </main>
  );
}
