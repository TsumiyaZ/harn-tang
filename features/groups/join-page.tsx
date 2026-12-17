"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Brand } from "@/components/layout/brand";
import { AvatarStack } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useToast } from "@/components/ui/toast";
import type { GroupPreview } from "@/lib/app-data";
import type { Member } from "@/lib/types";
import { initialsOf, thb, toneForId } from "@/lib/utils";

type PreviewState =
  | { status: "loading" }
  | { status: "found"; group: GroupPreview }
  | { status: "missing" }
  | { status: "error" };

export function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const router = useRouter();
  const toast = useToast();
  const { joinGroup, currentUser } = useApp();
  const [preview, setPreview] = useState<PreviewState>({ status: "loading" });
  const [joining, setJoining] = useState(false);

  const normalized = decodeURIComponent(code).trim().toUpperCase();

  useEffect(() => {
    let active = true;

    fetch(`/api/groups/preview?code=${encodeURIComponent(normalized)}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        if (response.status === 404) return null;
        if (!response.ok) throw new Error("preview_failed");
        const data = (await response.json()) as { group?: GroupPreview };
        return data.group ?? null;
      })
      .then((group) => {
        if (!active) return;
        setPreview(group ? { status: "found", group } : { status: "missing" });
      })
      .catch(() => {
        if (active) setPreview({ status: "error" });
      });

    return () => {
      active = false;
    };
  }, [normalized]);

  const groupMembers = useMemo<Member[]>(() => {
    if (preview.status !== "found") return [];
    return preview.group.members.map((member) => ({
      id: member.id,
      name: member.name,
      initial: initialsOf(member.name),
      tone: toneForId(member.id),
      picture: member.avatarUrl,
    }));
  }, [preview]);

  async function join() {
    if (preview.status !== "found" || joining) return;
    setJoining(true);
    try {
      const groupId = await joinGroup(preview.group.inviteCode);
      if (!groupId) {
        toast("เข้าร่วมกลุ่มไม่สำเร็จ ลองเปิดลิงก์ใหม่อีกครั้ง", "error");
        return;
      }
      toast(`เข้าร่วมกลุ่ม "${preview.group.name}" แล้ว`, "success");
      router.push(`/groups/${groupId}`);
    } catch {
      toast("เข้าร่วมกลุ่มไม่สำเร็จ ลองเปิดลิงก์ใหม่อีกครั้ง", "error");
    } finally {
      setJoining(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-surface px-4 py-12">
      <ThemeToggle className="absolute right-4 top-4 border border-border-subtle bg-surface-container-lowest" />

      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-center">
          <Brand href="/groups" />
        </div>

        {preview.status === "loading" ? (
          <div className="flex flex-col items-center rounded-2xl border border-border-subtle bg-surface-container-lowest p-10 text-center shadow-soft">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary-fixed text-primary">
              <Icon name="progress_activity" size={24} className="animate-spin" />
            </span>
            <p className="mt-3 text-body-md text-text-muted">
              กำลังตรวจสอบคำเชิญ...
            </p>
          </div>
        ) : preview.status === "found" ? (
          <div className="animate-fade-up rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 shadow-soft">
            <div className="text-center">
              <GroupAvatar
                emoji={preview.group.emoji}
                imageUrl={preview.group.imageUrl}
                name={preview.group.name}
                size="xl"
                className="mx-auto"
              />
              <p className="mt-3.5 text-label-sm font-semibold text-primary">
                คำเชิญเข้าร่วมกลุ่ม
              </p>
              <h1 className="mt-1 text-headline-md font-bold text-text-primary">
                {preview.group.name}
              </h1>
              <p className="mt-1 text-body-md text-text-muted">
                {preview.group.location ?? "หารค่าใช้จ่ายกับเพื่อนได้ง่ายขึ้น"}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-xl bg-surface-container-low p-3.5">
              <div className="flex items-center gap-3">
                <AvatarStack members={groupMembers} max={4} size="sm" />
                <div>
                  <p className="text-label-lg font-semibold text-text-primary">
                    {preview.group.memberCount} คนในกลุ่ม
                  </p>
                  <p className="money text-label-sm text-text-muted">
                    ยอดรวม {thb(preview.group.total)}
                  </p>
                </div>
              </div>
              <span className="money rounded-lg bg-surface-container-lowest px-2.5 py-1 text-label-sm font-semibold text-primary">
                {preview.group.inviteCode}
              </span>
            </div>

            {groupMembers.length > 0 && (
              <p className="mt-3.5 text-center text-label-md leading-relaxed text-text-muted">
                สมาชิก: {groupMembers.map((member) => member.name).join(", ")}
              </p>
            )}

            <div className="mt-6 space-y-3">
              {preview.group.isMember ? (
                <>
                  <div className="flex items-center justify-center gap-1.5 rounded-xl bg-owed-to-you/10 px-3 py-2 text-label-md font-medium text-owed-to-you">
                    <Icon name="check_circle" size={16} filled />
                    คุณเป็นสมาชิกกลุ่มนี้อยู่แล้ว
                  </div>
                  <Button
                    size="lg"
                    fullWidth
                    onClick={() => router.push(`/groups/${preview.group.id}`)}
                    iconRight={<Icon name="arrow_forward" size={18} />}
                  >
                    เปิดกลุ่ม
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="lg"
                    fullWidth
                    loading={joining}
                    onClick={join}
                    icon={<Icon name="group_add" size={18} />}
                  >
                    เข้าร่วมกลุ่มนี้
                  </Button>
                  <p className="text-center text-label-sm text-text-muted">
                    เข้าร่วมด้วยบัญชี {currentUser.name || "Google ของคุณ"}
                  </p>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="animate-fade-up rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-error-container text-error">
              <Icon
                name={preview.status === "missing" ? "link_off" : "cloud_off"}
                size={24}
              />
            </span>
            <h1 className="mt-4 text-headline-sm text-text-primary">
              {preview.status === "missing"
                ? "ลิงก์เชิญไม่ถูกต้อง"
                : "โหลดคำเชิญไม่สำเร็จ"}
            </h1>
            <p className="mt-1.5 text-body-md leading-relaxed text-text-muted">
              {preview.status === "missing" ? (
                <>
                  ไม่พบรหัส{" "}
                  <span className="money font-semibold text-text-primary">
                    {normalized || "—"}
                  </span>{" "}
                  ในระบบ ลองตรวจสอบลิงก์จากเพื่อนอีกครั้ง
                </>
              ) : (
                "เกิดข้อผิดพลาดชั่วคราว กรุณาลองรีเฟรชหน้าอีกครั้ง"
              )}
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

        <p className="text-center text-label-sm text-text-muted">
          <Link href="/groups" className="font-medium text-primary hover:underline">
            กลับไปหน้าหลัก
          </Link>
        </p>
      </div>
    </main>
  );
}
