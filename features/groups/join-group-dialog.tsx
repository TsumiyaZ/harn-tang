"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { AvatarStack } from "@/components/ui/avatar";
import { thb } from "@/lib/utils";
import { groupTotal } from "@/lib/finance";

export function JoinGroupDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const {
    groups,
    bills,
    members,
    joinGroup,
  } = useApp();

  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const normalized = value
    .trim()
    .replace(/^.*\/join\//i, "")
    .replace(/[/?#].*$/, "")
    .toUpperCase();
  const preview = groups.find(
    (group) => group.inviteCode.toUpperCase() === normalized,
  );

  function close() {
    setValue("");
    setError("");
    onClose();
  }

  function submit() {
    const groupId = joinGroup(value);
    if (!groupId) {
      setError("ไม่พบกลุ่มจากรหัสนี้ ลองตรวจสอบอีกครั้ง");
      return;
    }
    const group = groups.find((item) => item.id === groupId);
    toast(`เข้าร่วมกลุ่ม "${group?.name ?? ""}" แล้ว`, "success");
    close();
    router.push(`/groups/${groupId}`);
  }

  return (
    <Modal
      open={open}
      onClose={close}
      eyebrow="เข้าร่วมกลุ่ม"
      title="มีรหัสหรือลิงก์เชิญไหม?"
      description="วางลิงก์เชิญหรือกรอกรหัส 6 ตัวอักษรเพื่อเข้าร่วมกลุ่มกับเพื่อน"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" fullWidth onClick={close}>
            ยกเลิก
          </Button>
          <Button
            fullWidth
            onClick={submit}
            icon={<Icon name="login" size={19} />}
          >
            เข้าร่วมกลุ่ม
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field
          label="รหัสกลุ่ม หรือลิงก์เชิญ"
          htmlFor="invite-code"
          error={error}
          hint="ตัวอย่างรหัสทดลอง: CMX66 (กลุ่มที่คุณยังไม่เป็นสมาชิก)"
        >
          <div className="flex gap-2">
            <TextInput
              id="invite-code"
              placeholder="CMX66"
              value={value}
              autoFocus
              onChange={(event) => {
                setValue(event.target.value);
                if (error) setError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") submit();
              }}
              className="uppercase tracking-[0.18em]"
            />
            <Button
              type="button"
              variant="soft"
              className="h-12 shrink-0"
              onClick={() => {
                setValue("CMX66");
                setError("");
              }}
            >
              ใช้รหัสตัวอย่าง
            </Button>
          </div>
        </Field>

        {preview && (
          <div className="animate-fade-up rounded-2xl border border-primary/25 bg-primary-fixed/40 p-3.5">
            <p className="mb-2 text-label-sm font-semibold uppercase tracking-wider text-primary">
              พบกลุ่ม
            </p>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-surface-container-lowest text-xl">
                {preview.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-title-md font-semibold text-text-primary">
                  {preview.name}
                </p>
                <p className="money text-label-md text-on-surface-variant">
                  {preview.memberIds.length} คน · ยอดรวม{" "}
                  {thb(groupTotal(bills, preview.id))}
                </p>
              </div>
              <AvatarStack
                members={members.filter((member) =>
                  preview.memberIds.includes(member.id),
                )}
                max={3}
                size="xs"
              />
            </div>
          </div>
        )}

        <div className="rounded-xl bg-surface-card p-3 text-label-md leading-relaxed text-on-surface-variant">
          <div className="flex gap-2">
            <Icon name="info" size={17} className="mt-0.5 shrink-0 text-primary" />
            <p>
              สมาชิกทุกคนในกลุ่มดูบิลและเพิ่มค่าใช้จ่ายได้เท่ากัน
              สิทธิ์ในการหารบิลจะเลือกได้เฉพาะคนในกลุ่มนี้เท่านั้น
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
