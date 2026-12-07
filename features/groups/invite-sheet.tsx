"use client";

import { useState } from "react";
import type { Group, Member } from "@/lib/types";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { AvatarStack } from "@/components/ui/avatar";
import { PromptPayQr } from "@/components/ui/promptpay-qr";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export function InviteSheet({
  open,
  onClose,
  group,
  members,
}: {
  open: boolean;
  onClose: () => void;
  group: Group;
  members: Member[];
}) {
  const toast = useToast();
  const [origin] = useState(() =>
    typeof window === "undefined" ? "" : window.location.origin,
  );
  const [copied, setCopied] = useState<"link" | "code" | null>(null);

  const inviteLink = `${origin || ""}/join/${group.inviteCode}`;

  async function copy(value: string, kind: "link" | "code") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      toast(kind === "link" ? "คัดลอกลิงก์เชิญแล้ว" : "คัดลอกรหัสกลุ่มแล้ว");
      setTimeout(() => setCopied(null), 1800);
    } catch {
      toast("คัดลอกไม่สำเร็จ ลองคัดลอกด้วยมืออีกครั้ง", "error");
    }
  }

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `เข้าร่วมกลุ่ม ${group.name} บนหารตังค์`,
          text: `มาร่วมหารบิลกลุ่ม "${group.name}" กัน`,
          url: inviteLink,
        });
        return;
      } catch {
        // user cancelled — fall back to copy below
      }
    }
    copy(inviteLink, "link");
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="เชิญเพื่อน"
      title={`ชวนเพื่อนเข้ากลุ่ม "${group.name}"`}
      description="ส่งลิงก์หรือรหัสให้เพื่อนกดเข้าร่วมได้ทันที"
      footer={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => copy(inviteLink, "link")}
            icon={<Icon name={copied === "link" ? "check" : "link"} size={19} />}
          >
            {copied === "link" ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
          </Button>
          <Button
            fullWidth
            onClick={share}
            icon={<Icon name="share" size={19} />}
          >
            แชร์ให้เพื่อน
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface-card p-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-surface-container-lowest text-xl">
              {group.emoji}
            </span>
            <div>
              <p className="text-label-sm text-text-muted">สมาชิกในกลุ่ม</p>
              <p className="text-label-lg font-semibold text-text-primary">
                {members.length} คน
              </p>
            </div>
          </div>
          <AvatarStack members={members} max={4} size="sm" />
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="w-52 rounded-2xl border border-border-subtle bg-surface-card p-3">
            <PromptPayQr
              payload={inviteLink || `/join/${group.inviteCode}`}
              label="ลิงก์เชิญเข้ากลุ่ม"
              className="w-full"
            />
          </div>
          <p className="text-center text-label-md text-text-muted">
            ให้เพื่อนสแกน QR หรือใช้ลิงก์ด้านล่าง
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-label-lg font-semibold text-text-primary">
            ลิงก์เชิญ
          </p>
          <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-container-lowest px-3 py-2">
            <Icon name="link" size={18} className="shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate text-label-md text-on-surface-variant">
              {inviteLink || `/join/${group.inviteCode}`}
            </span>
            <button
              type="button"
              onClick={() => copy(inviteLink, "link")}
              className="press rounded-lg px-2 py-1 text-label-md font-semibold text-primary hover:bg-primary-fixed/50"
            >
              คัดลอก
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-label-lg font-semibold text-text-primary">
            รหัสเข้าร่วมกลุ่ม
          </p>
          <div className="flex items-center justify-between rounded-xl border border-dashed border-primary/35 bg-primary-fixed/35 px-4 py-3">
            <span className="money text-headline-sm font-bold tracking-[0.3em] text-primary">
              {group.inviteCode}
            </span>
            <button
              type="button"
              onClick={() => copy(group.inviteCode, "code")}
              className={cn(
                "press flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-label-md font-semibold transition-colors",
                copied === "code"
                  ? "bg-owed-to-you/15 text-owed-to-you"
                  : "bg-surface-container-lowest text-primary hover:bg-surface-card",
              )}
            >
              <Icon
                name={copied === "code" ? "check" : "content_copy"}
                size={16}
              />
              {copied === "code" ? "คัดลอกแล้ว" : "คัดลอก"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
