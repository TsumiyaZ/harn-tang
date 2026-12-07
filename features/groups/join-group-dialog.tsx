"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";

export function JoinGroupDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const { joinGroup } = useApp();

  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function close() {
    setValue("");
    setError("");
    setSubmitting(false);
    onClose();
  }

  async function submit() {
    if (submitting) return;
    if (!value.trim()) {
      setError("กรอกรหัสกลุ่มหรือลิงก์เชิญก่อนนะ");
      return;
    }

    setSubmitting(true);
    try {
      const groupId = await joinGroup(value);
      if (!groupId) {
        setError("ไม่พบกลุ่มจากรหัสนี้ ลองตรวจสอบอีกครั้ง");
        return;
      }
      toast("เข้าร่วมกลุ่มแล้ว", "success");
      close();
      router.push(`/groups/${groupId}`);
    } catch {
      setError("เข้าร่วมกลุ่มไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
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
          <Button variant="secondary" fullWidth onClick={close} disabled={submitting}>
            ยกเลิก
          </Button>
          <Button
            fullWidth
            onClick={submit}
            loading={submitting}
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
          hint="ตัวอย่างลิงก์: https://.../join/ABCDEF"
        >
          <TextInput
            id="invite-code"
            placeholder="ABCDEF"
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
        </Field>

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
