"use client";

import { useState } from "react";
import type { Group, Member } from "@/lib/types";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { AvatarStack } from "@/components/ui/avatar";
import { GroupAvatar } from "@/components/ui/group-avatar";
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
      size="sm"
      eyebrow="เชิญเพื่อน"
      title={`ชวนเข้ากลุ่ม "${group.name}"`}
      description="ให้เพื่อนสแกน QR หรือส่งลิงก์เชิญด้านล่าง"
      footer={
        <div className="flex gap-2.5">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => copy(inviteLink, "link")}
            icon={<Icon name={copied === "link" ? "check" : "link"} size={18} />}
          >
            {copied === "link" ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
          </Button>
          <Button
            fullWidth
            onClick={share}
            icon={<Icon name="share" size={18} />}
          >
            แชร์ให้เพื่อน
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-xl bg-surface-container-low p-3">
          <div className="flex items-center gap-2.5">
            <GroupAvatar
              emoji={group.emoji}
              imageUrl={group.imageUrl}
              name={group.name}
              size="sm"
              className="bg-surface-container-lowest"
            />
            <div>
              <p className="text-label-sm text-text-muted">สมาชิกปัจจุบัน</p>
              <p className="text-label-lg font-semibold text-text-primary">
                {members.length} คน
              </p>
            </div>
          </div>
          <AvatarStack members={members} max={4} size="xs" />
        </div>

        <div className="flex flex-col items-center gap-2">
          <PromptPayQr
            payload={inviteLink || `/join/${group.inviteCode}`}
            label="ลิงก์เชิญเข้ากลุ่ม"
            className="w-48 p-3.5 shadow-none"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-container-low/60 px-3.5 py-2.5">
            <div>
              <p className="text-label-sm text-text-muted">รหัสเข้าร่วมกลุ่ม</p>
              <p className="money text-headline-sm font-bold tracking-[0.22em] text-primary">
                {group.inviteCode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copy(group.inviteCode, "code")}
              className={cn(
                "press ring-focus flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-label-md font-semibold transition-colors",
                copied === "code"
                  ? "border-owed-to-you/30 bg-owed-to-you/10 text-owed-to-you"
                  : "border-border-subtle bg-surface-container-lowest text-text-primary hover:bg-surface-container-low",
              )}
            >
              <Icon
                name={copied === "code" ? "check" : "content_copy"}
                size={15}
              />
              {copied === "code" ? "คัดลอกแล้ว" : "คัดลอก"}
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-container-lowest px-3 py-2">
            <Icon name="link" size={17} className="shrink-0 text-text-muted" />
            <span className="min-w-0 flex-1 truncate text-label-md text-on-surface-variant">
              {inviteLink || `/join/${group.inviteCode}`}
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
