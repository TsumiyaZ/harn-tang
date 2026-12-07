"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Brand } from "@/components/layout/brand";
import { AvatarStack } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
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

        {preview.status === "loading" ? (
          <div className="flex flex-col items-center rounded-[26px] border border-border-subtle bg-surface-container-lowest p-10 text-center shadow-[0_24px_70px_rgba(15,23,42,0.1)]">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary-fixed text-primary">
              <Icon name="progress_activity" size={26} className="animate-spin" />
            </span>
            <p className="mt-4 text-body-md text-on-surface-variant">
              กำลังตรวจสอบคำเชิญ...
            </p>
          </div>
        ) : preview.status === "found" ? (
          <div className="animate-fade-up overflow-hidden rounded-[26px] border border-border-subtle bg-surface-container-lowest shadow-[0_24px_70px_rgba(15,23,42,0.1)]">
            <div className="bg-hero px-5 py-7 text-center text-on-primary">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/20 text-4xl backdrop-blur-sm">
                {preview.group.emoji}
              </span>
              <p className="mt-3 text-label-md font-semibold uppercase tracking-[0.16em] text-on-primary/80">
                คำเชิญเข้าร่วมกลุ่ม
              </p>
              <h1 className="mt-1 text-headline-md font-bold">
                {preview.group.name}
              </h1>
              <p className="mt-1 text-body-md text-on-primary/85">
                {preview.group.location ?? "หารค่าใช้จ่ายกับเพื่อนได้ง่ายขึ้น"}
              </p>
            </div>

            <div className="space-y-5 p-5">
              <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface-card p-3.5">
                <div className="flex items-center gap-3">
                  <AvatarStack members={groupMembers} max={4} size="md" />
                  <div>
                    <p className="text-label-lg font-semibold text-text-primary">
                      {preview.group.memberCount} คนในกลุ่ม
                    </p>
                    <p className="money text-label-md text-on-surface-variant">
                      ยอดรวม {thb(preview.group.total)}
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-primary-fixed px-2.5 py-1 text-label-sm font-semibold text-primary">
                  {preview.group.inviteCode}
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

              {preview.group.isMember ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-xl bg-owed-to-you/10 px-3.5 py-2.5 text-label-md text-owed-to-you">
                    <Icon name="check_circle" size={17} filled />
                    คุณเป็นสมาชิกกลุ่มนี้อยู่แล้ว
                  </div>
                  <Button
                    size="lg"
                    fullWidth
                    onClick={() => router.push(`/groups/${preview.group.id}`)}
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
                    การเข้าร่วมจะใช้บัญชี {currentUser.name || "Google ของคุณ"}
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="animate-fade-up rounded-[26px] border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-[0_24px_70px_rgba(15,23,42,0.1)]">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-error-container text-error">
              <Icon name={preview.status === "missing" ? "link_off" : "cloud_off"} size={30} />
            </span>
            <h1 className="mt-4 text-headline-sm text-text-primary">
              {preview.status === "missing"
                ? "ลิงก์เชิญไม่ถูกต้อง"
                : "โหลดคำเชิญไม่สำเร็จ"}
            </h1>
            <p className="mt-1 text-body-md leading-relaxed text-on-surface-variant">
              {preview.status === "missing" ? (
                <>
                  รหัส{" "}
                  <span className="font-semibold text-text-primary">
                    {normalized || "—"}
                  </span>{" "}
                  ไม่พบในระบบ ตรวจสอบลิงก์จากเพื่อนอีกครั้ง
                  หรือเข้าร่วมด้วยรหัสกลุ่มจากหน้าแรก
                </>
              ) : (
                "เกิดข้อผิดพลาดชั่วคราว กรุณาลองรีเฟรชหน้านี้อีกครั้ง"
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

        <p className="mt-5 text-center text-label-md text-text-muted">
          ยังไม่มีบัญชี?{" "}
          <Link href="/" className="font-semibold text-primary hover:underline">
            เข้าสู่ระบบด้วย Google
          </Link>
        </p>
      </div>
    </main>
  );
}
